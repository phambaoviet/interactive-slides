import type { ApiResult } from "@slides/shared";
import type { PublicQuizState } from "@slides/shared/views/viewer";
import { CircleCheck, CircleX, Lock } from "lucide-react";
import { useState } from "react";
import { Button, Sheet, StatusPill } from "@/design-system";
import { messageFor } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { optionLetter } from "./optionLetter";
import { QuizResultChart } from "./QuizResultChart";

type QuizViewerSheetProps = {
  open: boolean;
  onClose: () => void;
  quiz: PublicQuizState;
  myAnswerOptionId: string | null;
  onSubmit: (runId: string, optionId: string) => Promise<ApiResult<null>>;
};

/** S3 · Quiz: chọn → "Gửi đáp án" (1 lần) → chờ công bố → kết quả. */
export function QuizViewerSheet({ open, onClose, quiz, myAnswerOptionId, onSubmit }: QuizViewerSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Quiz" meta={<StatusPill status={quiz.status} />}>
      {/* key theo runId: quiz mới → xóa lựa chọn cũ */}
      <QuizBody key={quiz.runId} quiz={quiz} myAnswerOptionId={myAnswerOptionId} onSubmit={onSubmit} />
    </Sheet>
  );
}

function QuizBody({ quiz, myAnswerOptionId, onSubmit }: Omit<QuizViewerSheetProps, "open" | "onClose">) {
  const [selected, setSelected] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitted = myAnswerOptionId !== null;
  const canAnswer = quiz.status === "OPEN" && !submitted;

  const submit = async () => {
    if (!selected) return;
    setSending(true);
    setError(null);
    const result = await onSubmit(quiz.runId, selected);
    setSending(false);
    if (!result.ok) setError(result.message ?? messageFor(result.code));
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-lg font-semibold leading-snug">{quiz.question}</p>

      {quiz.status === "REVEALED" ? (
        <RevealedBody quiz={quiz} myAnswerOptionId={myAnswerOptionId} />
      ) : (
        <>
          <div role="radiogroup" aria-label="Các lựa chọn" className="flex flex-col gap-2">
            {quiz.options.map((option, i) => {
              const chosen = (submitted ? myAnswerOptionId : selected) === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  disabled={!canAnswer || sending}
                  onClick={() => setSelected(option.id)}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-3 rounded-card border-2 px-4 py-3 text-left text-base transition-colors duration-[var(--dur-fade)]",
                    chosen ? "border-primary bg-primary/5 font-semibold" : "border-border bg-surface",
                    !canAnswer && !chosen && "opacity-60",
                  )}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-neutral-soft font-bold">
                    {optionLetter(i)}
                  </span>
                  <span className="flex-1">{option.text}</span>
                  {chosen && <CircleCheck aria-hidden className="size-5 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>

          {canAnswer && (
            <Button variant="primary" size="lg" fullWidth disabled={!selected} loading={sending} onClick={submit}>
              Gửi đáp án
            </Button>
          )}
          {submitted && (
            <p role="status" className="m-0 flex items-center gap-2 rounded-card bg-success-soft px-4 py-3 font-medium text-success">
              <CircleCheck aria-hidden className="size-5 shrink-0" /> Đã gửi — chờ giảng viên công bố
            </p>
          )}
          {!submitted && quiz.status === "CLOSED" && (
            <p role="status" className="m-0 flex items-center gap-2 rounded-card bg-neutral-soft px-4 py-3 font-medium text-ink-muted">
              <Lock aria-hidden className="size-5 shrink-0" /> Quiz đã đóng
            </p>
          )}
          {error && (
            <p role="alert" className="m-0 text-sm font-medium text-danger">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function RevealedBody({
  quiz,
  myAnswerOptionId,
}: {
  quiz: Extract<PublicQuizState, { status: "REVEALED" }>;
  myAnswerOptionId: string | null;
}) {
  const correctIndex = quiz.options.findIndex((o) => o.id === quiz.correctOptionId);
  const right = myAnswerOptionId === quiz.correctOptionId;
  return (
    <div className="flex flex-col gap-4">
      {myAnswerOptionId && (
        <p
          role="status"
          className={cn(
            "m-0 flex items-center gap-2 rounded-card px-4 py-3 font-semibold",
            right ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
          )}
        >
          {right ? <CircleCheck aria-hidden className="size-5" /> : <CircleX aria-hidden className="size-5" />}
          {right ? "Bạn trả lời đúng!" : "Bạn trả lời chưa đúng"}
        </p>
      )}
      <QuizResultChart
        size="mobile"
        options={quiz.options}
        distribution={quiz.distribution}
        total={quiz.totalAnswers}
        correctOptionId={quiz.correctOptionId}
        mineOptionId={myAnswerOptionId}
      />
      <p className="m-0 text-sm text-ink-muted">{quiz.totalAnswers} lượt trả lời</p>
      <div className="rounded-card bg-neutral-soft px-4 py-3">
        <p className="m-0 font-semibold">Đáp án {optionLetter(correctIndex)}</p>
        <p className="m-0 text-ink-muted">{quiz.explanation}</p>
      </div>
    </div>
  );
}
