import type { ShownQuestion } from "../question.js";
import type { ReactionKind } from "../reaction.js";
import type { SessionStatus } from "../session.js";
import type { PublicSlide } from "../slide.js";
import type { PublicQuizState } from "./public-quiz.js";

export type { PublicQuizState } from "./public-quiz.js";

/** Dữ liệu gửi cho điện thoại Sinh viên. */
export type ViewerView = {
  role: "viewer";
  sessionId: string;
  participantId: string;
  status: SessionStatus;
  deckTitle: string;
  currentSlideId: string;
  /** Chỉ các slide đã công bố (sắp theo `order`). */
  publishedSlides: PublicSlide[];
  /** Tổng số slide của bài — chỉ để hiện "4/6", không lộ nội dung. */
  totalSlides: number;
  activeQuiz: PublicQuizState | null;
  /** optionId sinh viên đã gửi cho quiz đang chạy (null nếu chưa gửi). */
  myAnswerOptionId: string | null;
  /** slideId -> biểu cảm hiện tại của chính sinh viên. */
  myReactions: Record<string, ReactionKind>;
  shownQuestion: ShownQuestion | null;
  /** Thời điểm (epoch ms) được gửi câu hỏi tiếp theo; null nếu không bị giới hạn. */
  questionCooldownUntil: number | null;
};
