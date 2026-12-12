import type { ApiErr, ErrorCode } from "@slides/shared";

/** Lỗi nghiệp vụ có mã — được REST và socket ack đổi thành `{ ok: false, code }`. */
export class ApiException extends Error {
  constructor(
    readonly code: ErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "ApiException";
  }
}

export const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_FAILED: 400,
  SESSION_NOT_FOUND: 404,
  SESSION_ENDED: 410,
  INVALID_JOIN_CODE: 404,
  SLIDE_NOT_PUBLISHED: 403,
  DECK_LOCKED_LIVE: 409,
  QUIZ_NOT_APPROVED: 409,
  QUIZ_RUN_ALREADY_ACTIVE: 409,
  QUIZ_NOT_OPEN: 409,
  QUIZ_ALREADY_ANSWERED: 409,
  INVALID_TRANSITION: 409,
  QUESTION_TOO_LONG: 400,
  QUESTION_RATE_LIMITED: 429,
  REACTION_RATE_LIMITED: 429,
  PPTX_INVALID: 400,
  PPTX_TOO_LARGE: 413,
  PASTE_TOO_LONG: 413,
  AI_FAILED: 502,
  AI_TIMEOUT: 504,
  INTERNAL: 500,
};

export const failure = (code: ErrorCode, message?: string): ApiErr =>
  message ? { ok: false, code, message } : { ok: false, code };

/** Prisma báo vi phạm ràng buộc duy nhất (P2002, hoặc 23505 của PostgreSQL qua driver adapter). */
export function isUniqueViolation(e: unknown): boolean {
  if (typeof e !== "object" || e === null) return false;
  const err = e as { code?: unknown; message?: unknown; cause?: unknown };
  if (err.code === "P2002" || err.code === "23505") return true;
  const msg = typeof err.message === "string" ? err.message : "";
  if (/unique constraint|duplicate key|23505/i.test(msg)) return true;
  return err.cause ? isUniqueViolation(err.cause) : false;
}
