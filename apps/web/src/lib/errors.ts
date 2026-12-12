import type { ApiErr, ErrorCode } from "@slides/shared";

/**
 * Bảng DUY NHẤT đổi mã lỗi `{ ok: false, code }` thành thông báo tiếng Việt
 * (docs/ui-ux-spec.md §5, quyết định 3).
 */
const MESSAGES: Record<ErrorCode, string> = {
  UNAUTHORIZED: "Bạn không có quyền truy cập phiên này.",
  FORBIDDEN: "Bạn không được phép thực hiện thao tác này.",
  NOT_FOUND: "Không tìm thấy dữ liệu.",
  VALIDATION_FAILED: "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại.",
  SESSION_NOT_FOUND: "Không tìm thấy phiên trình chiếu.",
  SESSION_ENDED: "Phiên trình chiếu đã kết thúc.",
  INVALID_JOIN_CODE: "Mã không đúng hoặc phiên chưa mở. Kiểm tra lại mã trên màn chiếu.",
  SLIDE_NOT_PUBLISHED: "Slide này chưa được chiếu.",
  DECK_LOCKED_LIVE: "Đang trình chiếu — chỉ sửa được quiz.",
  QUIZ_NOT_APPROVED: "Quiz chưa được duyệt nên chưa mở được.",
  QUIZ_RUN_ALREADY_ACTIVE: "Đang có một quiz chạy. Hãy hoàn tất quiz đó trước.",
  QUIZ_NOT_OPEN: "Quiz đã đóng.",
  QUIZ_ALREADY_ANSWERED: "Bạn đã gửi đáp án cho quiz này.",
  INVALID_TRANSITION: "Không thể chuyển quiz sang trạng thái này.",
  QUESTION_TOO_LONG: "Câu hỏi tối đa 300 ký tự.",
  QUESTION_RATE_LIMITED: "Bạn vừa gửi câu hỏi. Vui lòng chờ một chút.",
  REACTION_RATE_LIMITED: "Bạn thao tác hơi nhanh, thử lại sau giây lát.",
  PPTX_INVALID: "Tệp không đúng định dạng .pptx.",
  PPTX_TOO_LARGE: "Tệp vượt quá 10 MB.",
  PASTE_TOO_LONG: "Nội dung vượt quá 12.000 ký tự.",
  AI_FAILED: "AI chưa xử lý được. Vui lòng thử lại.",
  AI_TIMEOUT: "AI phản hồi quá lâu. Vui lòng thử lại.",
  INTERNAL: "Có lỗi xảy ra. Vui lòng thử lại.",
};

export function messageFor(code: ErrorCode): string {
  return MESSAGES[code];
}

export function errorMessage(err: Pick<ApiErr, "code">): string {
  return messageFor(err.code);
}

/** Lỗi ném ra từ client REST (`apiClient`): mã nghiệp vụ của server hoặc lỗi mạng (`INTERNAL`). */
export class ApiError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message?: string) {
    super(message ?? messageFor(code));
    this.name = "ApiError";
    this.code = code;
  }
}

/** Thông báo tiếng Việt cho mọi lỗi bắt được trong mutation/query. */
export function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : messageFor("INTERNAL");
}
