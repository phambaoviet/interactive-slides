import type { ReactionCounts } from "@slides/shared";
import type { HostView } from "@slides/shared/views/host";
import { distributionOf } from "./common.js";
import type { Snapshot } from "../snapshot.js";

/** Chỉ giảng viên (hostToken) nhận view này: có ghi chú, slide kế tiếp, tiến độ và phân bố trực tiếp. */
export function toHostView(snap: Snapshot, extras: { onlineCount: number }): HostView {
  const current = snap.slides.find((s) => s.id === snap.session.currentSlideId) ?? snap.slides[0];
  if (!current) throw new Error("Bài giảng không có slide");
  const reactionsBySlide: Record<string, ReactionCounts> = {};
  for (const r of snap.reactions) {
    const counts = (reactionsBySlide[r.slideId] ??= { understood: 0, confused: 0 });
    if (r.kind === "UNDERSTOOD") counts.understood += 1;
    else counts.confused += 1;
  }
  const active = snap.activeRun;
  return {
    role: "host",
    session: snap.session,
    projectorToken: snap.projectorToken,
    deckTitle: snap.deckTitle,
    slides: snap.slides,
    currentSlide: current,
    nextSlide: snap.slides.find((s) => s.order === current.order + 1) ?? null,
    onlineCount: extras.onlineCount,
    approvedQuizzes: snap.quizzes.filter((q) => q.status === "APPROVED"),
    activeQuizRun: active
      ? {
          run: active.run,
          quiz: active.quiz,
          submittedCount: active.answers.length,
          distribution: distributionOf(active.quiz, active.answers),
        }
      : null,
    questions: snap.questions,
    reactionsBySlide,
  };
}
