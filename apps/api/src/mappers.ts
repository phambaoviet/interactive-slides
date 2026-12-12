import type { Quiz, QuizOption, Slide, SlideContent } from "@slides/shared";
import type { Prisma } from "./generated/prisma/client.js";
import type { Quiz as DbQuiz, Slide as DbSlide } from "./generated/prisma/client.js";

export const toJson = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue;

export function toSlide(row: DbSlide): Slide {
  return {
    id: row.id,
    deckId: row.deckId,
    order: row.order,
    content: row.content as SlideContent,
    notes: row.notes,
  };
}

export function toQuiz(row: DbQuiz): Quiz {
  return {
    id: row.id,
    deckId: row.deckId,
    sourceSlideId: row.sourceSlideId,
    question: row.question,
    options: row.options as QuizOption[],
    correctOptionId: row.correctOptionId,
    explanation: row.explanation,
    status: row.status,
    origin: row.origin,
  };
}
