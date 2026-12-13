import type { ReactionKind } from "@slides/shared";
import type { ViewerView } from "@slides/shared/views/viewer";
import { ChevronLeft, ChevronRight, CircleCheck, ListChecks, Lock, MessageCircleQuestion } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { Button, ConnectionBanner, Spinner } from "@/design-system";
import { QuestionSheet } from "@/features/qa/QuestionSheet";
import { ShownQuestionBanner } from "@/features/qa/ShownQuestionBanner";
import { QuizViewerSheet } from "@/features/quiz/QuizViewerSheet";
import { ReactionBar } from "@/features/reaction/ReactionBar";
import { neighbours, selectViewingSlide, useViewerStore } from "@/features/session/stores/viewerStore";
import { useViewerSession } from "@/features/session/viewer/useViewerSession";
import { ViewerModeBanner } from "@/features/session/ViewerModeBanner";
import { SlideRenderer } from "@/features/slides/SlideRenderer";
import { messageFor } from "@/lib/errors";

/** Thông báo ngắn (lỗi server từ chối) nổi phía trên thanh thao tác, tự tắt sau 3 giây. */
function ViewerNotice() {
  const notice = useViewerStore((s) => s.notice);
  const setNotice = useViewerStore((s) => s.setNotice);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice, setNotice]);
  return (
    <div role="status" aria-live="polite">
      {notice && <p className="m-0 animate-fade-in bg-ink px-4 py-2 text-center text-sm text-white">{notice}</p>}
    </div>
  );
}

/** S2–S5 · Điện thoại sinh viên (thiết kế ở 360px, vùng chạm ≥48px). */
export default function LivePage() {
  const { id } = useParams();
  useViewerSession(id);
  const view = useViewerStore((s) => s.view);
  const connection = useViewerStore((s) => s.connection);
  const error = useViewerStore((s) => s.error);

  if (!view) {
    return (
      <>
        <ConnectionBanner status={connection} />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
          {error ? (
            <p role="alert" className="m-0 font-medium text-danger">
              {error.message ?? messageFor(error.code)}
            </p>
          ) : connection === "offline" ? (
            <p className="m-0 text-ink-muted">Không kết nối được tới lớp. Phiên có thể chưa mở hoặc đã kết thúc.</p>
          ) : (
            <>
              <Spinner className="size-6 text-primary" />
              <p className="m-0 text-ink-muted">Đang kết nối tới bài giảng…</p>
            </>
          )}
          {(error || connection === "offline") && (
            <Button variant="primary" size="lg" asChild>
              <Link to="/join" className="no-underline">
                Nhập mã khác
              </Link>
            </Button>
          )}
        </div>
      </>
    );
  }

  if (view.status === "ENDED") return <EndedScreen deckTitle={view.deckTitle} />;
  return <Lecture view={view} />;
}

function Lecture({ view }: { view: ViewerView }) {
  const connection = useViewerStore((s) => s.connection);
  const mode = useViewerStore((s) => s.mode);
  const reviewSlideId = useViewerStore((s) => s.reviewSlideId);
  const sheet = useViewerStore((s) => s.sheet);
  const actions = useViewerStore((s) => s.actions);
  const { stepSlide, backToLecture, openSheet, closeSheet } = useViewerStore.getState();
  const [reacting, setReacting] = useState(false);

  const selection = { view, mode, reviewSlideId };
  const viewing = selectViewingSlide(selection);
  const { prev, next } = neighbours(selection);
  const lecture = view.publishedSlides.find((s) => s.id === view.currentSlideId);
  const quiz = view.activeQuiz;

  useQuizAutoOpen(view);

  const atLectureEdge = !next && viewing?.id === view.currentSlideId;
  const myReaction: ReactionKind | null = viewing ? (view.myReactions[viewing.id] ?? null) : null;

  const toggleReaction = async (kind: ReactionKind) => {
    if (!viewing || !actions) return;
    setReacting(true);
    const result = await actions.react(viewing.id, myReaction === kind ? null : kind);
    setReacting(false);
    useViewerStore.getState().setNotice(result.ok ? null : (result.message ?? messageFor(result.code)));
  };

  const quizNeedsAnswer = quiz?.status === "OPEN" && view.myAnswerOptionId === null;
  const showQuizBanner = quiz !== null && sheet !== "quiz" && (quizNeedsAnswer || quiz.status === "REVEALED");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-b border-border bg-surface px-4">
        <p className="m-0 min-w-0 flex-1 truncate font-semibold">{view.deckTitle}</p>
        <span className="inline-flex items-center gap-1.5 text-sm">
          <span aria-hidden className="size-2 rounded-pill bg-live" />
          <span className="sr-only">Đang trực tiếp, lớp đang ở slide</span>
          <span className="font-mono tabular-nums">
            {(lecture?.order ?? 0) + 1}/{view.totalSlides}
          </span>
        </span>
      </header>

      <ConnectionBanner status={connection} />

      {mode === "review" && viewing && lecture && (
        <ViewerModeBanner viewingIndex={viewing.order} lectureIndex={lecture.order} onBack={backToLecture} />
      )}

      {showQuizBanner && quiz && (
        <div role="status" className="flex animate-fade-in items-center gap-3 bg-primary/10 px-4 py-2">
          <ListChecks aria-hidden className="size-5 shrink-0 text-primary" />
          <p className="m-0 flex-1 text-sm font-medium">
            {quiz.status === "REVEALED" ? "Đã có kết quả quiz" : "Có quiz đang mở"}
          </p>
          <Button variant="primary" size="lg" onClick={() => openSheet("quiz")}>
            {quiz.status === "REVEALED" ? "Xem" : "Trả lời"}
          </Button>
        </div>
      )}

      <main className="flex flex-1 flex-col gap-3 p-4">
        {viewing ? (
          <SlideRenderer size="mobile" content={viewing.content} slideId={viewing.id} />
        ) : (
          <p className="m-0 text-ink-muted">Chưa có slide nào được chiếu.</p>
        )}

        <nav aria-label="Chuyển slide" className="flex items-center justify-between">
          <Button
            variant="secondary"
            size="lg"
            className="w-12 px-0"
            disabled={!prev}
            onClick={() => stepSlide(-1)}
            aria-label="Slide trước"
          >
            <ChevronLeft aria-hidden />
          </Button>
          <p className="m-0 font-mono tabular-nums text-ink-muted">
            <span className="font-bold text-ink">{(viewing?.order ?? 0) + 1}</span>/{view.totalSlides}
          </p>
          <Button
            variant="secondary"
            size="lg"
            className="w-12 px-0"
            disabled={!next}
            onClick={() => stepSlide(1)}
            aria-label={atLectureEdge ? "Slide sau (chưa được chiếu)" : "Slide sau"}
          >
            {atLectureEdge ? <Lock aria-hidden /> : <ChevronRight aria-hidden />}
          </Button>
        </nav>
        {atLectureEdge && mode === "follow" && (
          <p className="m-0 -mt-1 text-center text-xs text-ink-muted">Bạn đang theo slide giảng viên chiếu</p>
        )}
      </main>

      <div className="sticky bottom-0 z-10 flex flex-col border-t border-border bg-surface">
        <ViewerNotice />
        {view.shownQuestion && (
          <ShownQuestionBanner key={view.shownQuestion.id} size="mobile" text={view.shownQuestion.text} />
        )}
        <div className="flex flex-col gap-2 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <ReactionBar current={myReaction} onToggle={toggleReaction} disabled={!viewing || reacting} />
          <Button size="lg" fullWidth onClick={() => openSheet("question")}>
            <MessageCircleQuestion aria-hidden /> Đặt câu hỏi
          </Button>
        </div>
      </div>

      {quiz && actions && (
        <QuizViewerSheet
          open={sheet === "quiz"}
          onClose={closeSheet}
          quiz={quiz}
          myAnswerOptionId={view.myAnswerOptionId}
          onSubmit={actions.submitAnswer}
        />
      )}
      {actions && (
        <QuestionSheet
          open={sheet === "question"}
          onClose={closeSheet}
          cooldownUntil={view.questionCooldownUntil}
          onSubmit={actions.askQuestion}
        />
      )}
    </div>
  );
}

/**
 * §6.8: quiz mới mở / vừa công bố → tự bật sheet nếu đang ở chế độ Theo dõi.
 * Ở chế độ Xem lại (hoặc đang soạn câu hỏi) chỉ hiện banner "Có quiz đang mở [Trả lời]".
 */
function useQuizAutoOpen(view: ViewerView) {
  const quiz = view.activeQuiz;
  const key = quiz ? `${quiz.runId}:${quiz.status}` : null;
  const seen = useRef<string | null>(null);
  useEffect(() => {
    const state = useViewerStore.getState();
    if (!key) {
      if (state.sheet === "quiz") state.closeSheet();
      seen.current = null;
      return;
    }
    if (key === seen.current) return;
    seen.current = key;
    if (state.mode !== "follow" || state.sheet === "question") return;
    const status = state.view?.activeQuiz?.status;
    const answered = state.view?.myAnswerOptionId !== null;
    if ((status === "OPEN" && !answered) || status === "REVEALED") state.openSheet("quiz");
  }, [key]);
}

function EndedScreen({ deckTitle }: { deckTitle: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <CircleCheck aria-hidden className="size-10 text-success" />
      <h1 className="m-0 text-xl font-semibold">Buổi học đã kết thúc</h1>
      <p className="m-0 text-ink-muted">{deckTitle} · Cảm ơn bạn đã tham gia!</p>
      <Button size="lg" asChild>
        <Link to="/join" className="no-underline">
          Vào lớp khác
        </Link>
      </Button>
    </div>
  );
}
