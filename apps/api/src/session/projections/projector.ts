import { toPublicSlide } from "@slides/shared";
import type { ProjectorView } from "@slides/shared/views/projector";
import { publicQuizOf, shownQuestionOf } from "./common.js";
import type { Snapshot } from "../snapshot.js";

/** Máy chiếu (projectorToken): chỉ nội dung công khai — không ghi chú, không slide kế tiếp. */
export function toProjectorView(snap: Snapshot, opts: { publicWebUrl: string }): ProjectorView {
  const { session } = snap;
  const current = snap.slides.find((s) => s.id === session.currentSlideId) ?? snap.slides[0];
  if (!current) throw new Error("Bài giảng không có slide");
  return {
    role: "projector",
    sessionId: session.id,
    status: session.status,
    currentSlide: toPublicSlide(current),
    join: session.qrVisible
      ? { code: session.joinCode, url: `${opts.publicWebUrl}/j/${session.joinCode}` }
      : null,
    activeQuiz: publicQuizOf(snap),
    shownQuestion: shownQuestionOf(snap),
  };
}
