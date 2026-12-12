import { z } from "zod";
import { MAX_PASTE_CHARS, MAX_SLIDE_COUNT, MIN_SLIDE_COUNT } from "./constants.js";
import { DeckSourceSchema } from "./deck.js";
import { IdSchema, IsoDateSchema } from "./ids.js";
import { ContentSlideContentSchema, TitleSlideContentSchema } from "./slide.js";

/** H3: tạo từ ý tưởng. */
export const IdeaRequestSchema = z.object({
  topic: z.string().trim().min(1).max(200),
  audience: z.string().trim().max(200),
  slideCount: z.number().int().min(MIN_SLIDE_COUNT).max(MAX_SLIDE_COUNT),
});
export type IdeaRequest = z.infer<typeof IdeaRequestSchema>;

/** H4: dán nội dung. */
export const PasteRequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_PASTE_CHARS),
});
export type PasteRequest = z.infer<typeof PasteRequestSchema>;

/** Slide nháp do AI/nhập .pptx sinh ra: chỉ có mẫu Tiêu đề hoặc Nội dung. */
export const DraftSlideSchema = z.object({
  content: z.discriminatedUnion("type", [TitleSlideContentSchema, ContentSlideContentSchema]),
  notes: z.string().max(5000),
});
export type DraftSlide = z.infer<typeof DraftSlideSchema>;

/** H6: bản nháp chung cho H3–H5 (`source` quyết định badge "Nháp AI" / "Từ PPTX"). */
export const DraftDeckSchema = z.object({
  title: z.string().trim().min(1).max(200),
  source: DeckSourceSchema,
  slides: z.array(DraftSlideSchema),
});
export type DraftDeck = z.infer<typeof DraftDeckSchema>;

/** H2: một dòng trong danh sách bài giảng. */
export const DeckSummarySchema = z.object({
  id: IdSchema,
  title: z.string(),
  source: DeckSourceSchema,
  slideCount: z.number().int().nonnegative(),
  approvedQuizCount: z.number().int().nonnegative(),
  draftQuizCount: z.number().int().nonnegative(),
  updatedAt: IsoDateSchema,
  /** Có giá trị khi bài đang LIVE → hiện nhãn đỏ + nút "Quay lại phiên". */
  liveSessionId: IdSchema.nullable(),
});
export type DeckSummary = z.infer<typeof DeckSummarySchema>;

/** H7: các nút AI ở panel ghi chú. */
export const NotesAiActionSchema = z.enum(["shorten", "suggest", "rewrite"]);
export type NotesAiAction = z.infer<typeof NotesAiActionSchema>;
