import { z } from "zod";
import { JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH } from "./constants.js";
import { IdSchema, IsoDateSchema } from "./ids.js";

export const SessionStatusSchema = z.enum(["LIVE", "ENDED"]);
export type SessionStatus = z.infer<typeof SessionStatusSchema>;

export const JoinCodeSchema = z
  .string()
  .length(JOIN_CODE_LENGTH)
  .regex(new RegExp(`^[${JOIN_CODE_ALPHABET}]+$`));
export type JoinCode = z.infer<typeof JoinCodeSchema>;

/** Chuẩn hóa mã người dùng gõ: viết hoa, bỏ ký tự không hợp lệ (0, O, 1, I…). */
export function normalizeJoinCode(input: string): string {
  return input
    .toUpperCase()
    .split("")
    .filter((ch) => JOIN_CODE_ALPHABET.includes(ch))
    .join("")
    .slice(0, JOIN_CODE_LENGTH);
}

export const SessionSchema = z.object({
  id: IdSchema,
  deckId: IdSchema,
  joinCode: JoinCodeSchema,
  status: SessionStatusSchema,
  currentSlideId: IdSchema,
  /** Slide giảng viên đã thực sự chiếu qua; slide bị nhảy qua KHÔNG có ở đây. */
  publishedSlideIds: z.array(IdSchema),
  /**
   * `order` lớn nhất giảng viên từng chiếu. Sinh viên chỉ xem được slide có
   * `order <= maxRevealedIndex` VÀ nằm trong `publishedSlideIds`.
   */
  maxRevealedIndex: z.number().int().nonnegative(),
  qrVisible: z.boolean(),
  startedAt: IsoDateSchema,
  endedAt: IsoDateSchema.nullable(),
});
export type Session = z.infer<typeof SessionSchema>;

/** Trạng thái kết nối socket phía client. */
export const ConnectionStatusSchema = z.enum(["online", "reconnecting", "offline"]);
export type ConnectionStatus = z.infer<typeof ConnectionStatusSchema>;
