import { z } from "zod";
import { MAX_QUESTION_CHARS } from "./constants.js";
import { IdSchema, IsoDateSchema } from "./ids.js";

export const QuestionStatusSchema = z.enum(["PENDING", "SHOWN", "ANSWERED", "HIDDEN"]);
export type QuestionStatus = z.infer<typeof QuestionStatusSchema>;

export const QuestionTextSchema = z.string().trim().min(1).max(MAX_QUESTION_CHARS);

export const QuestionSchema = z.object({
  id: IdSchema,
  sessionId: IdSchema,
  participantId: IdSchema,
  text: QuestionTextSchema,
  status: QuestionStatusSchema,
  createdAt: IsoDateSchema,
});
export type Question = z.infer<typeof QuestionSchema>;

/** Câu hỏi đang được chiếu — chỉ phần công khai (không lộ participantId). */
export const ShownQuestionSchema = QuestionSchema.pick({ id: true, text: true });
export type ShownQuestion = z.infer<typeof ShownQuestionSchema>;
