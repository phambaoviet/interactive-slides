import { toPublicSlide } from "@slides/shared";
import type { PublicSlide, QuizDistribution, Slide } from "@slides/shared";
import type { PublicQuizState } from "@slides/shared/views/projector";
import type { Snapshot } from "../snapshot.js";

/** Slide sinh viên được xem: đã thực sự chiếu VÀ order <= maxRevealedIndex (bất biến #2). */
export function publishedSlidesOf(snap: Snapshot): PublicSlide[] {
  return snap.slides.filter((s) => isPublished(snap.session, s)).map(toPublicSlide);
}

export function isPublished(
  session: { publishedSlideIds: string[]; maxRevealedIndex: number },
  slide: Pick<Slide, "id" | "order">,
): boolean {
  return session.publishedSlideIds.includes(slide.id) && slide.order <= session.maxRevealedIndex;
}

export function distributionOf(
  quiz: { options: Array<{ id: string }> },
  answers: Array<{ optionId: string }>,
): QuizDistribution {
  const dist: QuizDistribution = Object.fromEntries(quiz.options.map((o) => [o.id, 0]));
  for (const a of answers) dist[a.optionId] = (dist[a.optionId] ?? 0) + 1;
  return dist;
}

/**
 * Quiz dạng công khai cho Máy chiếu và Sinh viên (bất biến #1): đáp án đúng, phân bố
 * và giải thích CHỈ có khi REVEALED.
 */
export function publicQuizOf(snap: Snapshot): PublicQuizState | null {
  const active = snap.activeRun;
  if (!active) return null;
  const { run, quiz, answers } = active;
  const base = { runId: run.id, question: quiz.question, options: quiz.options };
  switch (run.status) {
    case "OPEN":
      return { ...base, status: "OPEN" };
    case "CLOSED":
      return { ...base, status: "CLOSED" };
    case "REVEALED":
      return {
        ...base,
        status: "REVEALED",
        distribution: distributionOf(quiz, answers),
        totalAnswers: answers.length,
        correctOptionId: quiz.correctOptionId,
        explanation: quiz.explanation,
      };
  }
}

export function shownQuestionOf(snap: Snapshot): { id: string; text: string } | null {
  const q = snap.questions.find((x) => x.status === "SHOWN");
  return q ? { id: q.id, text: q.text } : null;
}
