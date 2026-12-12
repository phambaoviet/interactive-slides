import { z } from "zod";
import { IdSchema } from "./ids.js";

/** 2 loại biểu cảm: "Em hiểu" / "Em chưa rõ". */
export const ReactionKindSchema = z.enum(["UNDERSTOOD", "CONFUSED"]);
export type ReactionKind = z.infer<typeof ReactionKindSchema>;

/** Chỉ giữ trạng thái mới nhất của mỗi sinh viên trên mỗi slide (null = đã bỏ chọn). */
export const ReactionSchema = z.object({
  sessionId: IdSchema,
  slideId: IdSchema,
  participantId: IdSchema,
  kind: ReactionKindSchema,
});
export type Reaction = z.infer<typeof ReactionSchema>;

export const ReactionCountsSchema = z.object({
  understood: z.number().int().nonnegative(),
  confused: z.number().int().nonnegative(),
});
export type ReactionCounts = z.infer<typeof ReactionCountsSchema>;
