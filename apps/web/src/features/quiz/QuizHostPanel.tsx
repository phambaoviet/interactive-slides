import type { HostView } from "@slides/shared/views/host";
import { Lock, Play } from "lucide-react";
import { useState } from "react";
import { Button, ConfirmDialog, StatusPill, VisibilityTag } from "@/design-system";
import { describeProjector, runHostAction } from "@/features/session/host/runHostAction";
import { QuizResultChart } from "./QuizResultChart";
import { QuizRunStepper } from "./QuizRunStepper";

/** Tab Quiz ở H9: vòng quiz đang chạy (tiến độ "Chỉ bạn thấy") + danh sách quiz đã duyệt. */
export function QuizHostPanel({ view }: { view: HostView }) {
  const [confirmClose, setConfirmClose] = useState(false);
  const active = view.activeQuizRun;
  const ended = view.session.status === "ENDED";
  const slideNumber = (slideId: string) => (view.slides.find((s) => s.id === slideId)?.order ?? 0) + 1;
  const currentQuizId = view.currentSlide.content.type === "QUIZ" ? view.currentSlide.content.quizId : null;
  const busy = active !== null && active.run.status !== "REVEALED";

  return (
    <div className="flex flex-col gap-5">
      {active && (
        <section aria-labelledby="active-quiz" className="flex flex-col gap-3">
          <div className="flex items-start gap-2">
            <h3 id="active-quiz" className="m-0 flex-1 text-base font-semibold leading-snug">
              {active.quiz.question}
            </h3>
            <StatusPill status={active.run.status} />
          </div>
          <QuizRunStepper status={active.run.status} />
          <p className="m-0 text-xs text-ink-muted">
            Máy chiếu đang hiện: <span className="font-semibold text-ink">{describeProjector(view)}</span>
          </p>

          <div className="flex flex-col gap-3 rounded-card border border-private/30 bg-private-soft/60 p-3">
            <VisibilityTag kind="private" detail="tiến độ và phân bố" />
            <p className="m-0 inline-flex items-center gap-1.5 text-sm">
              <Lock aria-hidden className="size-3.5 text-private" />
              Đã nộp{" "}
              <span className="font-mono font-bold tabular-nums">
                {active.submittedCount}/{Math.max(view.onlineCount, active.submittedCount)}
              </span>
            </p>
            <QuizResultChart
              size="compact"
              options={active.quiz.options}
              distribution={active.distribution}
              total={active.submittedCount}
              correctOptionId={active.quiz.correctOptionId}
            />
          </div>

          <div className="flex gap-2">
            {active.run.status === "OPEN" && (
              <Button variant="danger" fullWidth onClick={() => setConfirmClose(true)}>
                Đóng quiz
              </Button>
            )}
            {active.run.status === "CLOSED" && (
              <Button variant="primary" fullWidth onClick={() => runHostAction((a) => a.revealQuiz())}>
                Công bố kết quả
              </Button>
            )}
            {active.run.status === "REVEALED" && (
              <Button fullWidth onClick={() => runHostAction((a) => a.dismissQuiz())}>
                Xong, về slide
              </Button>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="approved-quizzes" className="flex flex-col gap-2">
        <h3 id="approved-quizzes" className="m-0 text-sm font-semibold text-ink-muted">
          Quiz đã duyệt của bài
        </h3>
        {view.approvedQuizzes.length === 0 ? (
          <p className="m-0 text-sm text-ink-muted">Bài này chưa có quiz nào được duyệt.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {view.approvedQuizzes.map((quiz) => {
              const running = active?.quiz.id === quiz.id && busy;
              return (
                <li key={quiz.id} className="flex items-start gap-3 rounded-card border border-border bg-surface p-3">
                  <div className="flex flex-1 flex-col gap-1.5">
                    <p className="m-0 line-clamp-2 text-sm font-medium">{quiz.question}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="inline-flex h-6 items-center rounded-pill bg-neutral-soft px-2 text-xs text-ink-muted">
                        Căn cứ: Slide {slideNumber(quiz.sourceSlideId)}
                      </span>
                      {quiz.id === currentQuizId && (
                        <span className="inline-flex h-6 items-center rounded-pill bg-neutral-soft px-2 text-xs font-semibold text-ink">
                          Quiz của slide này
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    disabled={ended || busy}
                    onClick={() => runHostAction((a) => a.openQuiz(quiz.id))}
                    aria-label={`Mở quiz: ${quiz.question}`}
                    className="min-h-11"
                  >
                    {running ? "Đang chạy" : (
                      <>
                        <Play aria-hidden /> Mở
                      </>
                    )}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirmClose}
        title="Đóng quiz?"
        description="Sinh viên sẽ không gửi đáp án được nữa. Thao tác này không hoàn tác được."
        confirmLabel="Đóng quiz"
        onCancel={() => setConfirmClose(false)}
        onConfirm={() => {
          runHostAction((a) => a.closeQuiz());
          setConfirmClose(false);
        }}
      />
    </div>
  );
}
