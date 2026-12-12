import { IdSchema, SlideContentSchema, DraftDeckSchema } from "@slides/shared";
import { Router } from "express";
import { z } from "zod";
import { QuizDraftBodySchema, SaveDeckBodySchema, type DeckStore } from "../decks.js";
import { parseBody, param, route } from "./util.js";

/** Bài giảng, slide và quiz (CRUD). */
export function contentRouter(store: DeckStore): Router {
  const r = Router();

  // ── Bài giảng ──
  r.get("/decks", route(() => store.listDecks()));
  r.post(
    "/decks",
    route(async (req) => {
      const body = parseBody(
        z.union([
          z.object({ draft: DraftDeckSchema, keptIndexes: z.array(z.number().int().nonnegative()).max(200) }),
          z.object({}).strict(),
        ]),
        req.body ?? {},
      );
      return "draft" in body ? store.createFromDraft(body.draft, body.keptIndexes) : store.createBlank();
    }),
  );
  r.get("/decks/:id", route((req) => store.getDeck(param(req, "id"))));
  r.put("/decks/:id", route((req) => store.saveDeck(param(req, "id"), parseBody(SaveDeckBodySchema, req.body))));
  r.delete("/decks/:id", route(async (req) => store.deleteDeck(param(req, "id"))));

  // ── Slide ──
  r.post(
    "/decks/:id/slides",
    route((req) => {
      const body = parseBody(
        z.object({
          content: SlideContentSchema,
          notes: z.string().max(5000).default(""),
          index: z.number().int().nonnegative().optional(),
        }),
        req.body,
      );
      return store.addSlide(param(req, "id"), body.content, body.notes, body.index);
    }),
  );
  r.post(
    "/decks/:id/slides/reorder",
    route((req) => {
      const body = parseBody(z.object({ slideIds: z.array(IdSchema).max(200) }), req.body);
      return store.reorderSlides(param(req, "id"), body.slideIds);
    }),
  );
  r.patch(
    "/slides/:id",
    route((req) => {
      const body = parseBody(
        z.object({ content: SlideContentSchema.optional(), notes: z.string().max(5000).optional() }),
        req.body,
      );
      return store.updateSlide(param(req, "id"), body);
    }),
  );
  r.delete("/slides/:id", route(async (req) => store.deleteSlide(param(req, "id"))));

  // ── Quiz ──
  r.get("/decks/:id/quizzes", route((req) => store.listQuizzes(param(req, "id"))));
  r.post(
    "/decks/:id/quizzes",
    route((req) => {
      const body = parseBody(z.object({ sourceSlideId: IdSchema.optional() }), req.body ?? {});
      return store.createManualQuiz(param(req, "id"), body.sourceSlideId);
    }),
  );
  r.patch("/quizzes/:id", route((req) => store.updateQuiz(param(req, "id"), parseBody(QuizDraftBodySchema, req.body))));
  r.post(
    "/quizzes/:id/approve",
    route((req) => {
      const body = req.body && Object.keys(req.body as object).length > 0 ? parseBody(QuizDraftBodySchema, req.body) : undefined;
      return store.approveQuiz(param(req, "id"), body);
    }),
  );
  r.delete("/quizzes/:id", route(async (req) => store.deleteQuiz(param(req, "id"))));

  return r;
}
