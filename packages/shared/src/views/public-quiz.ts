import type { QuizDistribution, QuizOption } from "../quiz.js";

/**
 * Quiz đang chạy, ở dạng an toàn để gửi cho Máy chiếu và Sinh viên.
 * Khi OPEN/CLOSED: KHÔNG có số lượt nộp, phân bố hay đáp án đúng.
 * Chỉ khi REVEALED mới có kết quả — khóa bất biến #1 ngay ở mức kiểu.
 */
type PublicQuizBase = {
  runId: string;
  question: string;
  options: QuizOption[];
};

export type PublicQuizOpen = PublicQuizBase & { status: "OPEN" };
export type PublicQuizClosed = PublicQuizBase & { status: "CLOSED" };
export type PublicQuizRevealed = PublicQuizBase & {
  status: "REVEALED";
  distribution: QuizDistribution;
  totalAnswers: number;
  correctOptionId: string;
  explanation: string;
};

export type PublicQuizState = PublicQuizOpen | PublicQuizClosed | PublicQuizRevealed;
