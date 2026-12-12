/** Giới hạn nghiệp vụ dùng chung cho cả web và api (docs/ui-ux-spec.md). */

/** Slide CONTENT tối đa 6 gạch đầu dòng. */
export const MAX_BULLETS = 6;

/** H3: số slide AI tạo từ ý tưởng (stepper 1–15). */
export const MIN_SLIDE_COUNT = 1;
export const MAX_SLIDE_COUNT = 15;

/** H4: ô dán nội dung tối đa 12.000 ký tự. */
export const MAX_PASTE_CHARS = 12_000;

/** H5: tệp .pptx tối đa 10 MB. */
export const MAX_PPTX_BYTES = 10 * 1024 * 1024;

/** Quiz có 2–4 lựa chọn. */
export const MIN_QUIZ_OPTIONS = 2;
export const MAX_QUIZ_OPTIONS = 4;

/** S4: câu hỏi của sinh viên tối đa 300 ký tự, mỗi 20 giây gửi 1 câu. */
export const MAX_QUESTION_CHARS = 300;
export const QUESTION_COOLDOWN_MS = 20_000;

/** S1: mã tham gia 6 ký tự, loại các ký tự dễ nhầm 0, O, 1, I. */
export const JOIN_CODE_LENGTH = 6;
export const JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
