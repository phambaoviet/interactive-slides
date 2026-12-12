/** Mã lỗi dùng chung cho mọi phản hồi `{ ok: false, code }` (REST và socket ack). */
export const ERROR_CODES = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "VALIDATION_FAILED",
  "SESSION_NOT_FOUND",
  "SESSION_ENDED",
  "INVALID_JOIN_CODE",
  "SLIDE_NOT_PUBLISHED",
  "DECK_LOCKED_LIVE",
  "QUIZ_NOT_APPROVED",
  "QUIZ_RUN_ALREADY_ACTIVE",
  "QUIZ_NOT_OPEN",
  "QUIZ_ALREADY_ANSWERED",
  "INVALID_TRANSITION",
  "QUESTION_TOO_LONG",
  "QUESTION_RATE_LIMITED",
  "REACTION_RATE_LIMITED",
  "PPTX_INVALID",
  "PPTX_TOO_LARGE",
  "PASTE_TOO_LONG",
  "AI_FAILED",
  "AI_TIMEOUT",
  "INTERNAL",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export type ApiOk<T> = { ok: true; data: T };
export type ApiErr = { ok: false; code: ErrorCode; message?: string };
export type ApiResult<T> = ApiOk<T> | ApiErr;
