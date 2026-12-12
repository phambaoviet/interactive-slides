import { IdeaRequestSchema, MAX_PASTE_CHARS, NotesAiActionSchema, SlideContentSchema, PasteRequestSchema } from "@slides/shared";
import { Router } from "express";
import { z } from "zod";
import type { AiService } from "../ai/service.js";
import type { Db } from "../db.js";
import type { DeckStore } from "../decks.js";
import { ApiException } from "../errors.js";
import { toSlide } from "../mappers.js";
import { parseBody, param, route } from "./util.js";

/** Mọi lệnh gọi AI đi qua đây (chỉ từ server) và đều đã validate bằng Zod. */
export function aiRouter(deps: { db: Db; store: DeckStore; ai: AiService }): Router {
  const { db, store, ai } = deps;
  const r = Router();

  r.post("/ai/generate-slides", route((req) => ai.generateSlides(parseBody(IdeaRequestSchema, req.body))));

  r.post(
    "/ai/paste-to-slides",
    route((req) => {
      const text = (req.body as { text?: unknown } | undefined)?.text;
      if (typeof text === "string" && text.length > MAX_PASTE_CHARS) throw new ApiException("PASTE_TOO_LONG");
      return ai.pasteToSlides(parseBody(PasteRequestSchema, req.body).text);
    }),
  );

  r.post(
    "/ai/generate-quiz",
    route(async (req) => {
      const body = parseBody(
        z.object({ deckId: z.string().min(1).max(100), slideIds: z.array(z.string().min(1).max(100)).min(1).max(10) }),
        req.body,
      );
      await store.assertEditable(body.deckId);
      const rows = await db.slide.findMany({ where: { deckId: body.deckId, id: { in: body.slideIds } }, orderBy: { order: "asc" } });
      if (rows.length === 0) throw new ApiException("NOT_FOUND");
      const generated = await ai.generateQuizzes(rows.map(toSlide));
      return store.insertDraftQuizzes(body.deckId, generated);
    }),
  );

  /** Tạo lại câu hỏi từ chính slide căn cứ; giữ id, đưa về DRAFT. */
  r.post(
    "/quizzes/:id/regenerate",
    route(async (req) => {
      const quiz = await store.getQuiz(param(req, "id"));
      await store.assertEditable(quiz.deckId);
      const slide = await db.slide.findFirst({ where: { id: quiz.sourceSlideId, deckId: quiz.deckId } });
      if (!slide) throw new ApiException("NOT_FOUND");
      const [fresh] = await ai.generateQuizzes([toSlide(slide)]);
      if (!fresh) throw new ApiException("AI_FAILED");
      return store.replaceQuizContent(quiz.id, fresh);
    }),
  );

  r.post(
    "/ai/rewrite-slide",
    route(async (req) => {
      const body = parseBody(
        z.object({
          content: SlideContentSchema,
          notes: z.string().max(5000).default(""),
          action: NotesAiActionSchema,
          target: z.enum(["notes", "bullets"]).default("notes"),
        }),
        req.body,
      );
      if (body.target === "bullets") {
        if (body.content.type !== "CONTENT") throw new ApiException("VALIDATION_FAILED");
        return { bullets: await ai.rewriteBullets(body.content.title, body.content.bullets, body.action) };
      }
      return { notes: await ai.rewriteNotes(body.content, body.notes, body.action) };
    }),
  );

  return r;
}
