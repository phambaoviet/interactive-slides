import type { Question } from "../question.js";
import type { Quiz, QuizDistribution, QuizRun } from "../quiz.js";
import type { ReactionCounts } from "../reaction.js";
import type { Session } from "../session.js";
import type { Slide } from "../slide.js";

/**
 * Dữ liệu CHỈ gửi cho Giảng viên (laptop). Chứa ghi chú, slide kế tiếp,
 * tiến độ nộp và phân bố trực tiếp — tuyệt đối không dùng ở Projector/Student.
 */
export type HostActiveQuizRun = {
  run: QuizRun;
  quiz: Quiz;
  /** Số người đã nộp (ví dụ 14/21) — "Chỉ bạn thấy". */
  submittedCount: number;
  /** Phân bố đáp án trực tiếp — "Chỉ bạn thấy" kể cả khi OPEN. */
  distribution: QuizDistribution;
};

export type HostView = {
  role: "host";
  session: Session;
  /** Token gắn vào URL máy chiếu (`/s/:id/projector?t=…`). */
  projectorToken: string;
  deckTitle: string;
  slides: Slide[];
  currentSlide: Slide;
  nextSlide: Slide | null;
  onlineCount: number;
  approvedQuizzes: Quiz[];
  activeQuizRun: HostActiveQuizRun | null;
  questions: Question[];
  /** slideId -> số 👍 / ❓ */
  reactionsBySlide: Record<string, ReactionCounts>;
};
