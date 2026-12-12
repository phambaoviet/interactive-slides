import type { ShownQuestion } from "../question.js";
import type { SessionStatus } from "../session.js";
import type { PublicSlide } from "../slide.js";
import type { PublicQuizState } from "./public-quiz.js";

export type { PublicQuizState } from "./public-quiz.js";

/** Dữ liệu gửi cho Máy chiếu: chỉ nội dung công khai. */
export type ProjectorView = {
  role: "projector";
  sessionId: string;
  status: SessionStatus;
  currentSlide: PublicSlide;
  /** Chỉ có giá trị khi giảng viên bật "QR máy chiếu". */
  join: { code: string; url: string } | null;
  activeQuiz: PublicQuizState | null;
  shownQuestion: ShownQuestion | null;
};
