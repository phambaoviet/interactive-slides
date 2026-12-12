import { z } from "zod";
import { MAX_QUIZ_OPTIONS, MIN_QUIZ_OPTIONS } from "./constants.js";
import { IdSchema, IsoDateSchema } from "./ids.js";

/** Vòng đời trước buổi học. */
export const QuizStatusSchema = z.enum(["DRAFT", "APPROVED"]);
export type QuizStatus = z.infer<typeof QuizStatusSchema>;

export const QuizOriginSchema = z.enum(["AI", "MANUAL"]);
export type QuizOrigin = z.infer<typeof QuizOriginSchema>;

export const QuizOptionSchema = z.object({
  id: IdSchema,
  text: z.string().trim().min(1).max(200),
});
export type QuizOption = z.infer<typeof QuizOptionSchema>;

export const QuizSchema = z
  .object({
    id: IdSchema,
    deckId: IdSchema,
    /** Slide làm căn cứ — chip "Căn cứ: Slide N". */
    sourceSlideId: IdSchema,
    question: z.string().trim().min(1).max(500),
    options: z.array(QuizOptionSchema).min(MIN_QUIZ_OPTIONS).max(MAX_QUIZ_OPTIONS),
    correctOptionId: IdSchema,
    explanation: z.string().trim().max(1000),
    status: QuizStatusSchema,
    origin: QuizOriginSchema,
  })
  .refine((q) => q.options.some((o) => o.id === q.correctOptionId), {
    message: "correctOptionId phải là một trong các lựa chọn",
    path: ["correctOptionId"],
  });
export type Quiz = z.infer<typeof QuizSchema>;

/** Vòng đời trong buổi học: OPEN -> CLOSED -> REVEALED. */
export const QuizRunStatusSchema = z.enum(["OPEN", "CLOSED", "REVEALED"]);
export type QuizRunStatus = z.infer<typeof QuizRunStatusSchema>;

export const QuizRunSchema = z.object({
  id: IdSchema,
  sessionId: IdSchema,
  quizId: IdSchema,
  status: QuizRunStatusSchema,
  openedAt: IsoDateSchema,
  closedAt: IsoDateSchema.nullable(),
  revealedAt: IsoDateSchema.nullable(),
});
export type QuizRun = z.infer<typeof QuizRunSchema>;

/** Mỗi participant chỉ nộp 1 lần / run (unique [quizRunId, participantId] ở DB). */
export const QuizAnswerSchema = z.object({
  quizRunId: IdSchema,
  participantId: IdSchema,
  optionId: IdSchema,
});
export type QuizAnswer = z.infer<typeof QuizAnswerSchema>;

/** Phân bố đáp án: optionId -> số lượt. */
export const QuizDistributionSchema = z.record(IdSchema, z.number().int().nonnegative());
export type QuizDistribution = z.infer<typeof QuizDistributionSchema>;

export const QUIZ_RUN_TRANSITIONS: Readonly<Record<QuizRunStatus, QuizRunStatus | null>> = {
  OPEN: "CLOSED",
  CLOSED: "REVEALED",
  REVEALED: null,
};
