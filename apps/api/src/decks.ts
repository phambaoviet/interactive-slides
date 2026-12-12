import { DeckSchema, DraftDeckSchema, QuizSchema, SlideSchema } from "@slides/shared";
import type { Deck, DeckSummary, DraftDeck, Quiz, QuizOption, Slide, SlideContent } from "@slides/shared";
import { z } from "zod";
import type { Db } from "./db.js";
import { ApiException } from "./errors.js";
import { toJson, toQuiz, toSlide } from "./mappers.js";

/** Thân yêu cầu lưu cả bài (PUT /decks/:id): chỉ nhận trường client được phép sửa. */
export const SaveDeckBodySchema = DeckSchema.pick({ title: true }).extend({
  slides: z.array(SlideSchema.pick({ id: true, content: true, notes: true })).max(200),
});
export type SaveDeckBody = z.infer<typeof SaveDeckBodySchema>;

/** Quiz nháp: cho phép dở dang (chuỗi rỗng); chỉ khi duyệt mới phải qua QuizSchema đầy đủ. */
export const QuizDraftBodySchema = z.object({
  sourceSlideId: z.string().min(1).optional(),
  question: z.string().max(500),
  options: z.array(z.object({ id: z.string().min(1).max(20), text: z.string().max(200) })).max(4),
  correctOptionId: z.string().max(20),
  explanation: z.string().max(1000),
});
export type QuizDraftBody = z.infer<typeof QuizDraftBodySchema>;

const slideType = (c: SlideContent) => c.type;
const newSlideId = () => crypto.randomUUID();

export class DeckStore {
  constructor(private readonly db: Db) {}

  async liveSessionId(deckId: string): Promise<string | null> {
    const s = await this.db.session.findFirst({ where: { deckId, status: "LIVE" }, select: { id: true } });
    return s?.id ?? null;
  }

  /** Bài phải tồn tại và không có phiên LIVE (DECK_LOCKED_LIVE). */
  async assertEditable(deckId: string): Promise<void> {
    const deck = await this.db.deck.findUnique({ where: { id: deckId }, select: { id: true } });
    if (!deck) throw new ApiException("NOT_FOUND");
    if (await this.liveSessionId(deckId)) throw new ApiException("DECK_LOCKED_LIVE");
  }

  // ── Bài giảng ──────────────────────────────────────────────────────────────

  async listDecks(): Promise<DeckSummary[]> {
    const [decks, live, quizGroups] = await Promise.all([
      this.db.deck.findMany({ orderBy: { updatedAt: "desc" }, include: { _count: { select: { slides: true } } } }),
      this.db.session.findMany({ where: { status: "LIVE" }, select: { id: true, deckId: true } }),
      this.db.quiz.groupBy({ by: ["deckId", "status"], _count: { _all: true } }),
    ]);
    return decks.map((d) => {
      const count = (status: "APPROVED" | "DRAFT") =>
        quizGroups.find((g) => g.deckId === d.id && g.status === status)?._count._all ?? 0;
      return {
        id: d.id,
        title: d.title,
        source: d.source,
        slideCount: d._count.slides,
        approvedQuizCount: count("APPROVED"),
        draftQuizCount: count("DRAFT"),
        updatedAt: d.updatedAt.toISOString(),
        liveSessionId: live.find((s) => s.deckId === d.id)?.id ?? null,
      };
    });
  }

  async getDeck(id: string): Promise<{ deck: Deck; liveSessionId: string | null }> {
    const row = await this.db.deck.findUnique({
      where: { id },
      include: { slides: { orderBy: { order: "asc" } } },
    });
    if (!row) throw new ApiException("NOT_FOUND");
    return {
      deck: {
        id: row.id,
        title: row.title,
        source: row.source,
        slides: row.slides.map(toSlide),
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      },
      liveSessionId: await this.liveSessionId(id),
    };
  }

  async createBlank(): Promise<{ id: string }> {
    const deck = await this.db.deck.create({
      data: {
        title: "Bài giảng chưa đặt tên",
        source: "BLANK",
        slides: {
          create: [
            {
              id: newSlideId(),
              order: 0,
              type: "TITLE",
              content: toJson({ type: "TITLE", title: "Tiêu đề bài giảng", subtitle: "" }),
            },
          ],
        },
      },
    });
    return { id: deck.id };
  }

  async createFromDraft(draft: DraftDeck, keptIndexes: number[]): Promise<{ id: string }> {
    const parsed = DraftDeckSchema.safeParse(draft);
    if (!parsed.success) throw new ApiException("VALIDATION_FAILED");
    const kept = parsed.data.slides.filter((_, i) => keptIndexes.includes(i));
    if (kept.length === 0) throw new ApiException("VALIDATION_FAILED");
    const deck = await this.db.deck.create({
      data: {
        title: parsed.data.title,
        source: parsed.data.source,
        slides: {
          create: kept.map((s, i) => ({
            id: newSlideId(),
            order: i,
            type: slideType(s.content),
            content: toJson(s.content),
            notes: s.notes,
          })),
        },
      },
    });
    return { id: deck.id };
  }

  /** Lưu cả bài: chuẩn hóa `order`, xóa slide vắng mặt (kéo theo quiz căn cứ), gỡ quizId mồ côi. */
  async saveDeck(id: string, body: SaveDeckBody): Promise<Deck> {
    await this.assertEditable(id);
    const ids = body.slides.map((s) => s.id);
    if (new Set(ids).size !== ids.length) throw new ApiException("VALIDATION_FAILED");
    if (ids.length === 0) throw new ApiException("VALIDATION_FAILED", "Bài giảng cần ít nhất 1 slide");

    await this.db.$transaction(async (tx) => {
      const foreign = await tx.slide.findFirst({ where: { id: { in: ids }, deckId: { not: id } }, select: { id: true } });
      if (foreign) throw new ApiException("VALIDATION_FAILED");
      await tx.slide.deleteMany({ where: { deckId: id, id: { notIn: ids } } });
      for (const [order, s] of body.slides.entries()) {
        await tx.slide.upsert({
          where: { id: s.id },
          create: { id: s.id, deckId: id, order, type: slideType(s.content), content: toJson(s.content), notes: s.notes },
          update: { order, type: slideType(s.content), content: toJson(s.content), notes: s.notes },
        });
      }
      await this.clearOrphanQuizRefs(tx, id);
      await tx.deck.update({ where: { id }, data: { title: body.title } });
    });
    return (await this.getDeck(id)).deck;
  }

  async deleteDeck(id: string): Promise<void> {
    await this.assertEditable(id);
    await this.db.deck.delete({ where: { id } });
  }

  private async clearOrphanQuizRefs(tx: Pick<Db, "slide" | "quiz">, deckId: string): Promise<void> {
    const quizIds = new Set((await tx.quiz.findMany({ where: { deckId }, select: { id: true } })).map((q) => q.id));
    const quizSlides = await tx.slide.findMany({ where: { deckId, type: "QUIZ" } });
    for (const row of quizSlides) {
      const c = row.content as SlideContent;
      if (c.type === "QUIZ" && c.quizId && !quizIds.has(c.quizId)) {
        await tx.slide.update({ where: { id: row.id }, data: { content: toJson({ ...c, quizId: null }) } });
      }
    }
  }

  // ── Slide ──────────────────────────────────────────────────────────────────

  async addSlide(deckId: string, content: SlideContent, notes: string, index?: number): Promise<Slide> {
    await this.assertEditable(deckId);
    const row = await this.db.$transaction(async (tx) => {
      const count = await tx.slide.count({ where: { deckId } });
      const at = Math.min(Math.max(index ?? count, 0), count);
      await tx.slide.updateMany({ where: { deckId, order: { gte: at } }, data: { order: { increment: 1 } } });
      const created = await tx.slide.create({
        data: { id: newSlideId(), deckId, order: at, type: slideType(content), content: toJson(content), notes },
      });
      await tx.deck.update({ where: { id: deckId }, data: { updatedAt: new Date() } });
      return created;
    });
    return toSlide(row);
  }

  private async slideRow(slideId: string) {
    const row = await this.db.slide.findUnique({ where: { id: slideId } });
    if (!row) throw new ApiException("NOT_FOUND");
    return row;
  }

  async updateSlide(slideId: string, patch: { content?: SlideContent; notes?: string }): Promise<Slide> {
    const cur = await this.slideRow(slideId);
    await this.assertEditable(cur.deckId);
    const row = await this.db.slide.update({
      where: { id: slideId },
      data: {
        ...(patch.content ? { content: toJson(patch.content), type: slideType(patch.content) } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      },
    });
    await this.db.deck.update({ where: { id: cur.deckId }, data: { updatedAt: new Date() } });
    return toSlide(row);
  }

  async deleteSlide(slideId: string): Promise<void> {
    const cur = await this.slideRow(slideId);
    await this.assertEditable(cur.deckId);
    await this.db.$transaction(async (tx) => {
      const total = await tx.slide.count({ where: { deckId: cur.deckId } });
      if (total <= 1) throw new ApiException("VALIDATION_FAILED", "Bài giảng cần ít nhất 1 slide");
      await tx.slide.delete({ where: { id: slideId } }); // quiz căn cứ vào slide này bị xóa theo
      await tx.slide.updateMany({ where: { deckId: cur.deckId, order: { gt: cur.order } }, data: { order: { decrement: 1 } } });
      await this.clearOrphanQuizRefs(tx, cur.deckId);
      await tx.deck.update({ where: { id: cur.deckId }, data: { updatedAt: new Date() } });
    });
  }

  async reorderSlides(deckId: string, orderedIds: string[]): Promise<Slide[]> {
    await this.assertEditable(deckId);
    const existing = await this.db.slide.findMany({ where: { deckId }, select: { id: true } });
    const same =
      orderedIds.length === existing.length &&
      new Set(orderedIds).size === orderedIds.length &&
      existing.every((s) => orderedIds.includes(s.id));
    if (!same) throw new ApiException("VALIDATION_FAILED");
    await this.db.$transaction([
      ...orderedIds.map((sid, order) => this.db.slide.update({ where: { id: sid }, data: { order } })),
      this.db.deck.update({ where: { id: deckId }, data: { updatedAt: new Date() } }),
    ]);
    return (await this.getDeck(deckId)).deck.slides;
  }

  // ── Quiz ───────────────────────────────────────────────────────────────────

  async listQuizzes(deckId: string): Promise<Quiz[]> {
    const deck = await this.db.deck.findUnique({ where: { id: deckId }, select: { id: true } });
    if (!deck) throw new ApiException("NOT_FOUND");
    return (await this.db.quiz.findMany({ where: { deckId }, orderBy: { createdAt: "asc" } })).map(toQuiz);
  }

  async getQuiz(id: string): Promise<Quiz> {
    const row = await this.db.quiz.findUnique({ where: { id } });
    if (!row) throw new ApiException("NOT_FOUND");
    return toQuiz(row);
  }

  async createManualQuiz(deckId: string, sourceSlideId?: string): Promise<Quiz> {
    await this.assertEditable(deckId);
    const slides = await this.db.slide.findMany({ where: { deckId }, orderBy: { order: "asc" }, select: { id: true } });
    const source = slides.find((s) => s.id === sourceSlideId) ?? slides[0];
    if (!source) throw new ApiException("NOT_FOUND");
    const row = await this.db.quiz.create({
      data: {
        deckId,
        sourceSlideId: source.id,
        question: "",
        options: toJson([
          { id: "a", text: "" },
          { id: "b", text: "" },
        ]),
        correctOptionId: "a",
        origin: "MANUAL",
      },
    });
    return toQuiz(row);
  }

  /** Lưu nháp lỏng; quiz đã APPROVED thì bản sửa vẫn phải hợp lệ đầy đủ. */
  async updateQuiz(id: string, body: QuizDraftBody): Promise<Quiz> {
    const cur = await this.getQuiz(id);
    await this.assertEditable(cur.deckId);
    const next = await this.mergeAndCheckSource(cur, body);
    if (cur.status === "APPROVED" && !QuizSchema.safeParse(next).success) throw new ApiException("VALIDATION_FAILED");
    return this.saveQuizRow(next);
  }

  async approveQuiz(id: string, body?: QuizDraftBody): Promise<Quiz> {
    const cur = await this.getQuiz(id);
    await this.assertEditable(cur.deckId);
    const merged = body ? await this.mergeAndCheckSource(cur, body) : cur;
    const next: Quiz = { ...merged, status: "APPROVED" };
    if (!QuizSchema.safeParse(next).success) throw new ApiException("VALIDATION_FAILED");
    return this.saveQuizRow(next);
  }

  private async mergeAndCheckSource(cur: Quiz, body: QuizDraftBody): Promise<Quiz> {
    const sourceSlideId = body.sourceSlideId ?? cur.sourceSlideId;
    if (sourceSlideId !== cur.sourceSlideId) {
      const slide = await this.db.slide.findFirst({ where: { id: sourceSlideId, deckId: cur.deckId }, select: { id: true } });
      if (!slide) throw new ApiException("VALIDATION_FAILED");
    }
    const options: QuizOption[] = body.options;
    return {
      ...cur,
      sourceSlideId,
      question: body.question,
      options,
      correctOptionId: body.correctOptionId,
      explanation: body.explanation,
    };
  }

  private async saveQuizRow(q: Quiz): Promise<Quiz> {
    const row = await this.db.quiz.update({
      where: { id: q.id },
      data: {
        sourceSlideId: q.sourceSlideId,
        question: q.question,
        options: toJson(q.options),
        correctOptionId: q.correctOptionId,
        explanation: q.explanation,
        status: q.status,
      },
    });
    return toQuiz(row);
  }

  async deleteQuiz(id: string): Promise<void> {
    const cur = await this.getQuiz(id);
    await this.assertEditable(cur.deckId);
    await this.db.$transaction(async (tx) => {
      await tx.quiz.delete({ where: { id } });
      await this.clearOrphanQuizRefs(tx, cur.deckId);
    });
  }

  async insertDraftQuizzes(
    deckId: string,
    items: Array<Pick<Quiz, "sourceSlideId" | "question" | "options" | "correctOptionId" | "explanation">>,
  ): Promise<Quiz[]> {
    await this.assertEditable(deckId);
    return this.db.$transaction(async (tx) => {
      const out: Quiz[] = [];
      for (const it of items) {
        const row = await tx.quiz.create({
          data: {
            deckId,
            sourceSlideId: it.sourceSlideId,
            question: it.question,
            options: toJson(it.options),
            correctOptionId: it.correctOptionId,
            explanation: it.explanation,
            status: "DRAFT",
            origin: "AI",
          },
        });
        out.push(toQuiz(row));
      }
      return out;
    });
  }

  /** AI viết lại quiz: giữ id, đưa về DRAFT để giảng viên duyệt lại. */
  async replaceQuizContent(
    id: string,
    it: Pick<Quiz, "question" | "options" | "correctOptionId" | "explanation">,
  ): Promise<Quiz> {
    const cur = await this.getQuiz(id);
    await this.assertEditable(cur.deckId);
    return this.saveQuizRow({ ...cur, ...it, status: "DRAFT", origin: "AI" } as Quiz);
  }
}

