import { z } from "zod";
import { MAX_BULLETS } from "./constants.js";
import { IdSchema } from "./ids.js";

export const SlideTypeSchema = z.enum(["TITLE", "CONTENT", "QUIZ"]);
export type SlideType = z.infer<typeof SlideTypeSchema>;

export const TitleSlideContentSchema = z.object({
  type: z.literal("TITLE"),
  title: z.string().trim().min(1).max(200),
  subtitle: z.string().trim().max(300).optional(),
});

export const ContentSlideContentSchema = z.object({
  type: z.literal("CONTENT"),
  title: z.string().trim().min(1).max(200),
  bullets: z.array(z.string().trim().min(1).max(300)).max(MAX_BULLETS),
});

export const QuizSlideContentSchema = z.object({
  type: z.literal("QUIZ"),
  /** Lời dẫn hiển thị trên slide; nội dung quiz thật nằm ở Quiz đã duyệt. */
  prompt: z.string().trim().min(1).max(300),
  quizId: IdSchema.nullable(),
});

/** Nội dung công khai của 1 slide — thứ duy nhất SlideRenderer được nhận. */
export const SlideContentSchema = z.discriminatedUnion("type", [
  TitleSlideContentSchema,
  ContentSlideContentSchema,
  QuizSlideContentSchema,
]);
export type SlideContent = z.infer<typeof SlideContentSchema>;
export type TitleSlideContent = z.infer<typeof TitleSlideContentSchema>;
export type ContentSlideContent = z.infer<typeof ContentSlideContentSchema>;
export type QuizSlideContent = z.infer<typeof QuizSlideContentSchema>;

/** Slide đầy đủ (chỉ Host/editor): có ghi chú riêng. */
export const SlideSchema = z.object({
  id: IdSchema,
  deckId: IdSchema,
  order: z.number().int().nonnegative(),
  content: SlideContentSchema,
  notes: z.string().max(5000),
});
export type Slide = z.infer<typeof SlideSchema>;

/** Slide đã lọc cho Máy chiếu/Sinh viên: KHÔNG có `notes`, `deckId`. */
export const PublicSlideSchema = SlideSchema.pick({ id: true, order: true, content: true });
export type PublicSlide = z.infer<typeof PublicSlideSchema>;

/** Projection phía server: bỏ mọi trường riêng tư. */
export function toPublicSlide(slide: Slide): PublicSlide {
  return { id: slide.id, order: slide.order, content: slide.content };
}
