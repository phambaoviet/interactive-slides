import { z } from "zod";
import { IdSchema, IsoDateSchema } from "./ids.js";
import { SlideSchema } from "./slide.js";

/** Nguồn tạo bộ slide — dùng cho badge "Nháp AI" / "Từ PPTX" ở H6. */
export const DeckSourceSchema = z.enum(["BLANK", "AI_IDEA", "AI_PASTE", "PPTX"]);
export type DeckSource = z.infer<typeof DeckSourceSchema>;

export const DeckSchema = z.object({
  id: IdSchema,
  title: z.string().trim().min(1).max(200),
  source: DeckSourceSchema,
  slides: z.array(SlideSchema),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});
export type Deck = z.infer<typeof DeckSchema>;
