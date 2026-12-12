import { QUESTION_COOLDOWN_MS } from "@slides/shared";
import type { ReactionKind } from "@slides/shared";
import type { ViewerView } from "@slides/shared/views/viewer";
import { publicQuizOf, publishedSlidesOf, shownQuestionOf } from "./common.js";
import type { Snapshot } from "../snapshot.js";

/** Điện thoại sinh viên (deviceToken): chỉ slide đã công bố + dữ liệu của chính mình. */
export function toViewerView(snap: Snapshot, participantId: string, now: number): ViewerView {
  const { session } = snap;
  const myReactions: Record<string, ReactionKind> = {};
  for (const r of snap.reactions) {
    if (r.participantId === participantId) myReactions[r.slideId] = r.kind;
  }
  const lastAsk = snap.lastQuestionAt[participantId];
  const cooldownUntil = lastAsk !== undefined ? lastAsk + QUESTION_COOLDOWN_MS : null;
  return {
    role: "viewer",
    sessionId: session.id,
    participantId,
    status: session.status,
    deckTitle: snap.deckTitle,
    currentSlideId: session.currentSlideId,
    publishedSlides: publishedSlidesOf(snap),
    totalSlides: snap.slides.length,
    activeQuiz: publicQuizOf(snap),
    myAnswerOptionId:
      snap.activeRun?.answers.find((a) => a.participantId === participantId)?.optionId ?? null,
    myReactions,
    shownQuestion: shownQuestionOf(snap),
    questionCooldownUntil: cooldownUntil !== null && cooldownUntil > now ? cooldownUntil : null,
  };
}
