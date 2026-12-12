import {
  MAX_QUESTION_CHARS,
  QUESTION_COOLDOWN_MS,
  QUIZ_RUN_TRANSITIONS,
  QuestionTextSchema,
  normalizeJoinCode,
  JOIN_CODE_LENGTH,
  toPublicSlide,
} from "@slides/shared";
import type { PublicSlide, QuestionStatus, QuizRunStatus, ReactionKind } from "@slides/shared";
import type { Db } from "../db.js";
import { ApiException, isUniqueViolation } from "../errors.js";
import { isPublished } from "./projections/common.js";
import { RateLimiter, type Clock } from "./rate-limit.js";
import { randomJoinCode, randomToken } from "./tokens.js";
import { toSlide } from "../mappers.js";

export const REACTION_INTERVAL_MS = 500;

export type CreatedSession = { sessionId: string; hostToken: string; joinCode: string };

type SessionListener = (sessionId: string) => void;

/**
 * Toàn bộ lệnh nghiệp vụ của một phiên. Lớp này KHÔNG biết vai trò — việc kiểm tra
 * vai trò làm ở tầng socket/REST; mỗi lệnh chỉ đảm bảo bất biến dữ liệu
 * (vòng đời quiz, chống nộp trùng, giới hạn xem slide, rate-limit).
 */
export class SessionService {
  private readonly listeners = new Set<SessionListener>();
  readonly limiter: RateLimiter;

  constructor(
    private readonly db: Db,
    private readonly clock: Clock = Date.now,
  ) {
    this.limiter = new RateLimiter(clock);
  }

  /** Đăng ký nhận thông báo "phiên đã đổi" để phát lại view. */
  onChange(fn: SessionListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private changed(sessionId: string): void {
    for (const fn of this.listeners) fn(sessionId);
  }

  // ── Tạo phiên / tra mã ─────────────────────────────────────────────────────

  async createSession(deckId: string): Promise<CreatedSession> {
    const deck = await this.db.deck.findUnique({
      where: { id: deckId },
      include: { slides: { orderBy: { order: "asc" } } },
    });
    if (!deck) throw new ApiException("NOT_FOUND");
    const first = deck.slides[0];
    if (!first) throw new ApiException("VALIDATION_FAILED", "Bài giảng chưa có slide");
    const live = await this.db.session.findFirst({ where: { deckId, status: "LIVE" }, select: { id: true } });
    if (live) throw new ApiException("DECK_LOCKED_LIVE");

    const hostToken = randomToken();
    for (let attempt = 0; attempt < 10; attempt++) {
      const joinCode = randomJoinCode();
      try {
        const row = await this.db.session.create({
          data: {
            deckId,
            joinCode,
            hostToken,
            projectorToken: randomToken(),
            currentSlideIndex: first.order,
            maxRevealedIndex: first.order,
            publishedSlideIds: [first.id],
          },
        });
        return { sessionId: row.id, hostToken, joinCode };
      } catch (e) {
        if (!isUniqueViolation(e)) throw e;
      }
    }
    throw new ApiException("INTERNAL", "Không tạo được mã tham gia");
  }

  async lookupJoinCode(input: string): Promise<{ sessionId: string }> {
    const code = normalizeJoinCode(input);
    if (code.length !== JOIN_CODE_LENGTH) throw new ApiException("INVALID_JOIN_CODE");
    const s = await this.db.session.findUnique({ where: { joinCode: code }, select: { id: true, status: true } });
    if (!s) throw new ApiException("INVALID_JOIN_CODE");
    if (s.status === "ENDED") throw new ApiException("SESSION_ENDED");
    return { sessionId: s.id };
  }

  /** deviceToken -> participantId (tạo mới nếu lần đầu). deviceToken không bao giờ rời server. */
  async joinParticipant(sessionId: string, deviceToken: string): Promise<string> {
    const p = await this.db.participant.upsert({
      where: { sessionId_deviceToken: { sessionId, deviceToken } },
      create: { sessionId, deviceToken },
      update: {},
      select: { id: true },
    });
    return p.id;
  }

  // ── Lệnh của Giảng viên ────────────────────────────────────────────────────

  private async liveSession(sessionId: string) {
    const s = await this.db.session.findUnique({ where: { id: sessionId } });
    if (!s) throw new ApiException("SESSION_NOT_FOUND");
    if (s.status === "ENDED") throw new ApiException("SESSION_ENDED");
    return s;
  }

  async changeSlide(sessionId: string, slideId: string): Promise<void> {
    const s = await this.liveSession(sessionId);
    const slide = await this.db.slide.findFirst({ where: { id: slideId, deckId: s.deckId } });
    if (!slide) throw new ApiException("NOT_FOUND");
    await this.db.$transaction(async (tx) => {
      const cur = await tx.session.findUniqueOrThrow({ where: { id: sessionId } });
      const revealedRun = cur.activeQuizRunId
        ? await tx.quizRun.findUnique({ where: { id: cur.activeQuizRunId }, select: { status: true } })
        : null;
      await tx.session.update({
        where: { id: sessionId },
        data: {
          currentSlideIndex: slide.order,
          maxRevealedIndex: Math.max(cur.maxRevealedIndex, slide.order),
          publishedSlideIds: cur.publishedSlideIds.includes(slide.id)
            ? cur.publishedSlideIds
            : [...cur.publishedSlideIds, slide.id],
          // §6.8: kết quả quiz đã công bố được gỡ khi giảng viên chuyển slide.
          ...(revealedRun?.status === "REVEALED" ? { activeQuizRunId: null } : {}),
        },
      });
    });
    this.changed(sessionId);
  }

  async setQrVisible(sessionId: string, visible: boolean): Promise<void> {
    await this.liveSession(sessionId);
    await this.db.session.update({ where: { id: sessionId }, data: { qrVisible: visible } });
    this.changed(sessionId);
  }

  async openQuiz(sessionId: string, quizId: string): Promise<void> {
    const s = await this.liveSession(sessionId);
    const quiz = await this.db.quiz.findFirst({ where: { id: quizId, deckId: s.deckId } });
    if (!quiz) throw new ApiException("NOT_FOUND");
    if (quiz.status !== "APPROVED") throw new ApiException("QUIZ_NOT_APPROVED");
    try {
      await this.db.$transaction(async (tx) => {
        const active = s.activeQuizRunId
          ? await tx.quizRun.findUnique({ where: { id: s.activeQuizRunId }, select: { status: true } })
          : null;
        if (active && active.status !== "REVEALED") throw new ApiException("QUIZ_RUN_ALREADY_ACTIVE");
        // Partial unique index ở DB là chốt chặn cuối khi hai lệnh chạy song song.
        const run = await tx.quizRun.create({ data: { sessionId, quizId } });
        await tx.session.update({ where: { id: sessionId }, data: { activeQuizRunId: run.id } });
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new ApiException("QUIZ_RUN_ALREADY_ACTIVE");
      throw e;
    }
    this.changed(sessionId);
  }

  /** OPEN → CLOSED → REVEALED, chỉ đi đúng 1 bước và nguyên tử. */
  async advanceQuiz(sessionId: string, from: QuizRunStatus): Promise<void> {
    const s = await this.liveSession(sessionId);
    if (!s.activeQuizRunId) throw new ApiException("NOT_FOUND");
    const next = QUIZ_RUN_TRANSITIONS[from];
    if (!next) throw new ApiException("INVALID_TRANSITION");
    const now = new Date();
    const { count } = await this.db.quizRun.updateMany({
      where: { id: s.activeQuizRunId, sessionId, status: from },
      data: {
        status: next,
        ...(next === "CLOSED" ? { closedAt: now } : {}),
        ...(next === "REVEALED" ? { revealedAt: now } : {}),
      },
    });
    if (count !== 1) throw new ApiException("INVALID_TRANSITION");
    this.changed(sessionId);
  }

  /** Gỡ kết quả đã công bố khỏi máy chiếu/điện thoại, quay về slide đang giảng. */
  async dismissQuiz(sessionId: string): Promise<void> {
    const s = await this.liveSession(sessionId);
    if (!s.activeQuizRunId) throw new ApiException("NOT_FOUND");
    const run = await this.db.quizRun.findUnique({ where: { id: s.activeQuizRunId } });
    if (!run || run.status !== "REVEALED") throw new ApiException("INVALID_TRANSITION");
    await this.db.session.update({ where: { id: sessionId }, data: { activeQuizRunId: null } });
    this.changed(sessionId);
  }

  async setQuestionStatus(sessionId: string, questionId: string, status: QuestionStatus): Promise<void> {
    await this.liveSession(sessionId);
    const q = await this.db.question.findFirst({ where: { id: questionId, sessionId } });
    if (!q) throw new ApiException("NOT_FOUND");
    await this.db.$transaction(async (tx) => {
      if (status === "SHOWN") {
        // Chỉ chiếu 1 câu một lúc: câu đang chiếu trước đó coi như đã trả lời.
        await tx.question.updateMany({
          where: { sessionId, status: "SHOWN", id: { not: questionId } },
          data: { status: "ANSWERED" },
        });
      }
      await tx.question.update({ where: { id: questionId }, data: { status } });
    });
    this.changed(sessionId);
  }

  async endSession(sessionId: string): Promise<void> {
    const s = await this.liveSession(sessionId);
    const now = new Date();
    await this.db.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: sessionId },
        data: { status: "ENDED", endedAt: now, qrVisible: false },
      });
      if (s.activeQuizRunId) {
        await tx.quizRun.updateMany({
          where: { id: s.activeQuizRunId, status: "OPEN" },
          data: { status: "CLOSED", closedAt: now },
        });
      }
    });
    this.limiter.clear(`${sessionId}:`);
    this.changed(sessionId);
  }

  // ── Lệnh của Sinh viên ─────────────────────────────────────────────────────

  /** Slide có được xem không: đã chiếu thật VÀ order <= maxRevealedIndex. */
  async getPublicSlide(sessionId: string, slideId: string): Promise<PublicSlide> {
    const s = await this.db.session.findUnique({
      where: { id: sessionId },
      select: { deckId: true, publishedSlideIds: true, maxRevealedIndex: true },
    });
    if (!s) throw new ApiException("SESSION_NOT_FOUND");
    const row = await this.db.slide.findFirst({ where: { id: slideId, deckId: s.deckId } });
    // Slide không tồn tại trả cùng mã để không lộ sự tồn tại của slide chưa chiếu.
    if (!row) throw new ApiException("SLIDE_NOT_PUBLISHED");
    const slide = toSlide(row);
    if (!isPublished(s, slide)) throw new ApiException("SLIDE_NOT_PUBLISHED");
    return toPublicSlide(slide);
  }

  async react(sessionId: string, participantId: string, slideId: string, kind: ReactionKind | null): Promise<void> {
    await this.liveSession(sessionId);
    await this.getPublicSlide(sessionId, slideId);
    if (!this.limiter.tryAcquire(`${sessionId}:react:${participantId}`, REACTION_INTERVAL_MS)) {
      throw new ApiException("REACTION_RATE_LIMITED");
    }
    if (kind === null) {
      await this.db.reaction.deleteMany({ where: { slideId, participantId } });
    } else {
      await this.db.reaction.upsert({
        where: { slideId_participantId: { slideId, participantId } },
        create: { sessionId, slideId, participantId, kind },
        update: { kind },
      });
    }
    this.changed(sessionId);
  }

  async submitAnswer(sessionId: string, participantId: string, runId: string, optionId: string): Promise<void> {
    await this.liveSession(sessionId);
    try {
      await this.db.$transaction(async (tx) => {
        // FOR SHARE: "đóng quiz" (UPDATE cùng dòng) phải chờ lượt nộp đang dở xong;
        // lượt nộp đến sau thấy CLOSED. Không thể có đáp án lọt vào sau khi đóng.
        const rows = await tx.$queryRaw<Array<{ status: string; quizId: string; sessionId: string }>>`
          SELECT "status"::text AS "status", "quizId", "sessionId" FROM "QuizRun" WHERE "id" = ${runId} FOR SHARE`;
        const run = rows[0];
        if (!run || run.sessionId !== sessionId || run.status !== "OPEN") throw new ApiException("QUIZ_NOT_OPEN");
        const quiz = await tx.quiz.findUniqueOrThrow({ where: { id: run.quizId }, select: { options: true } });
        const options = quiz.options as Array<{ id: string }>;
        if (!options.some((o) => o.id === optionId)) throw new ApiException("VALIDATION_FAILED");
        await tx.answer.create({ data: { quizRunId: runId, participantId, optionId } });
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new ApiException("QUIZ_ALREADY_ANSWERED");
      throw e;
    }
    this.changed(sessionId);
  }

  async askQuestion(sessionId: string, participantId: string, rawText: string): Promise<void> {
    await this.liveSession(sessionId);
    if (rawText.trim().length > MAX_QUESTION_CHARS) throw new ApiException("QUESTION_TOO_LONG");
    const parsed = QuestionTextSchema.safeParse(rawText);
    if (!parsed.success) throw new ApiException("VALIDATION_FAILED");

    const key = `${sessionId}:ask:${participantId}`;
    const previous = this.limiter.lastAt(key);
    // Khởi tạo từ DB để cooldown sống qua khởi động lại server; kiểm-và-đặt phía dưới là đồng bộ.
    const lastRow =
      previous === undefined
        ? await this.db.question.findFirst({
            where: { sessionId, participantId },
            orderBy: { createdAt: "desc" },
            select: { createdAt: true },
          })
        : null;
    if (!this.limiter.tryAcquire(key, QUESTION_COOLDOWN_MS, lastRow?.createdAt.getTime())) {
      throw new ApiException("QUESTION_RATE_LIMITED");
    }
    try {
      await this.db.question.create({ data: { sessionId, participantId, text: parsed.data } });
    } catch (e) {
      this.limiter.release(key, previous);
      throw e;
    }
    this.changed(sessionId);
  }

  /** Dùng khi viewer vừa kết nối/ngắt: chỉ cần phát lại view (số người online đổi). */
  touch(sessionId: string): void {
    this.changed(sessionId);
  }
}
