import type { Question, Quiz, QuizRun, ReactionKind, Session, Slide } from "@slides/shared";
import type { Db } from "../db.js";
import { ApiException } from "../errors.js";
import { toQuiz, toSlide } from "../mappers.js";

/**
 * Ảnh chụp toàn bộ trạng thái một phiên, đọc một lần rồi đưa cho các hàm projection.
 * CỐ Ý không chứa `hostToken` và `deviceToken` nên projection không thể làm lộ chúng.
 */
export type Snapshot = {
  session: Session;
  projectorToken: string;
  deckTitle: string;
  /** Sắp theo `order`. */
  slides: Slide[];
  /** Mọi quiz của bài (cả DRAFT) — chỉ projection của host được lọc APPROVED. */
  quizzes: Quiz[];
  activeRun: {
    run: QuizRun;
    quiz: Quiz;
    answers: Array<{ participantId: string; optionId: string }>;
  } | null;
  questions: Question[];
  reactions: Array<{ slideId: string; participantId: string; kind: ReactionKind }>;
  /** participantId -> epoch ms câu hỏi gần nhất (tính cooldown cho sinh viên). */
  lastQuestionAt: Record<string, number>;
};

export async function loadSnapshot(db: Db, sessionId: string): Promise<Snapshot> {
  const row = await db.session.findUnique({ where: { id: sessionId } });
  if (!row) throw new ApiException("SESSION_NOT_FOUND");

  const [deck, slideRows, quizRows, runRow, questionRows, reactionRows] = await Promise.all([
    db.deck.findUniqueOrThrow({ where: { id: row.deckId }, select: { title: true } }),
    db.slide.findMany({ where: { deckId: row.deckId }, orderBy: { order: "asc" } }),
    db.quiz.findMany({ where: { deckId: row.deckId }, orderBy: { createdAt: "asc" } }),
    row.activeQuizRunId
      ? db.quizRun.findUnique({ where: { id: row.activeQuizRunId }, include: { answers: true } })
      : Promise.resolve(null),
    db.question.findMany({ where: { sessionId }, orderBy: { createdAt: "desc" } }),
    db.reaction.findMany({ where: { sessionId } }),
  ]);

  const slides = slideRows.map(toSlide);
  const quizzes = quizRows.map(toQuiz);
  const current = slides[row.currentSlideIndex] ?? slides[0];
  if (!current) throw new ApiException("INTERNAL", "Bài giảng không có slide");

  const quiz = runRow ? quizzes.find((q) => q.id === runRow.quizId) : undefined;
  const lastQuestionAt: Record<string, number> = {};
  for (const q of questionRows) {
    const t = q.createdAt.getTime();
    if (t > (lastQuestionAt[q.participantId] ?? 0)) lastQuestionAt[q.participantId] = t;
  }

  return {
    session: {
      id: row.id,
      deckId: row.deckId,
      joinCode: row.joinCode,
      status: row.status,
      currentSlideId: current.id,
      publishedSlideIds: row.publishedSlideIds,
      maxRevealedIndex: row.maxRevealedIndex,
      qrVisible: row.qrVisible,
      startedAt: row.startedAt.toISOString(),
      endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    },
    projectorToken: row.projectorToken,
    deckTitle: deck.title,
    slides,
    quizzes,
    activeRun:
      runRow && quiz
        ? {
            run: {
              id: runRow.id,
              sessionId: runRow.sessionId,
              quizId: runRow.quizId,
              status: runRow.status,
              openedAt: runRow.openedAt.toISOString(),
              closedAt: runRow.closedAt ? runRow.closedAt.toISOString() : null,
              revealedAt: runRow.revealedAt ? runRow.revealedAt.toISOString() : null,
            },
            quiz,
            answers: runRow.answers.map((a) => ({ participantId: a.participantId, optionId: a.optionId })),
          }
        : null,
    questions: questionRows.map((q) => ({
      id: q.id,
      sessionId: q.sessionId,
      participantId: q.participantId,
      text: q.text,
      status: q.status,
      createdAt: q.createdAt.toISOString(),
    })),
    reactions: reactionRows.map((r) => ({ slideId: r.slideId, participantId: r.participantId, kind: r.kind })),
    lastQuestionAt,
  };
}
