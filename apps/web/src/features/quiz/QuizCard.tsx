import { MAX_QUIZ_OPTIONS, MIN_QUIZ_OPTIONS, QuizSchema, type Quiz, type Slide } from "@slides/shared";
import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Card, ConfirmDialog, Field, Input, Skeleton, StatusPill, Textarea } from "@/design-system";
import { errorText } from "@/lib/errors";
import { optionLetter } from "./optionLetter";
import { useApproveQuiz, useDeleteQuiz, useRegenerateQuiz, useUpdateQuiz } from "./queries";

type QuizCardProps = {
  quiz: Quiz;
  slides: readonly Slide[];
  /** Slide đang mở ở panel đối chiếu. */
  focusedSlideId: string | null;
  onFocusSlide: (slideId: string) => void;
};

const OPTION_IDS = ["a", "b", "c", "d"];

/** H8 · Thẻ quiz sửa tại chỗ: câu hỏi, 2–4 đáp án, đáp án đúng, giải thích, căn cứ. */
export function QuizCard({ quiz, slides, focusedSlideId, onFocusSlide }: QuizCardProps) {
  const serverJson = JSON.stringify(quiz);
  const [draft, setDraft] = useState<Quiz>(quiz);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  useEffect(() => setDraft(JSON.parse(serverJson) as Quiz), [serverJson]);

  const update = useUpdateQuiz(quiz.deckId);
  const approve = useApproveQuiz(quiz.deckId);
  const regenerate = useRegenerateQuiz(quiz.deckId);
  const remove = useDeleteQuiz(quiz.deckId);

  const dirty = JSON.stringify(draft) !== serverJson;
  const slideIndex = slides.findIndex((s) => s.id === draft.sourceSlideId);
  const busy = update.isPending || approve.isPending || regenerate.isPending || remove.isPending;
  const error = localError ?? [update, approve, regenerate, remove].find((m) => m.isError)?.error;
  const set = (patch: Partial<Quiz>) => {
    setLocalError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const setOption = (id: string, text: string) => set({ options: draft.options.map((o) => (o.id === id ? { ...o, text } : o)) });
  const addOption = () => {
    const id = OPTION_IDS.find((x) => !draft.options.some((o) => o.id === x));
    if (id) set({ options: [...draft.options, { id, text: "" }] });
  };
  const removeOption = (id: string) => {
    const options = draft.options.filter((o) => o.id !== id);
    set({ options, correctOptionId: draft.correctOptionId === id ? (options[0]?.id ?? "") : draft.correctOptionId });
  };

  const submit = () => {
    if (!QuizSchema.safeParse(draft).success) {
      setLocalError("Cần có câu hỏi, 2–4 đáp án không để trống và chọn một đáp án đúng.");
      return;
    }
    approve.mutate(draft);
  };

  return (
    <Card aria-label={`Quiz: ${quiz.question || "chưa có câu hỏi"}`} className="relative flex flex-col gap-4 p-4" aria-busy={regenerate.isPending}>
      {regenerate.isPending && (
        <div role="status" className="absolute inset-0 z-10 flex flex-col gap-3 rounded-card bg-surface/95 p-4">
          <p className="m-0 font-semibold">AI đang tạo lại quiz…</p>
          <Skeleton className="h-8" />
          <Skeleton className="h-8" />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill status={quiz.status} />
        <span className="text-xs text-ink-muted">{quiz.origin === "AI" ? "Do AI tạo" : "Tạo thủ công"}</span>
        <button
          type="button"
          onClick={() => onFocusSlide(draft.sourceSlideId)}
          aria-pressed={focusedSlideId === draft.sourceSlideId}
          className="ml-auto inline-flex min-h-8 items-center rounded-pill border border-border px-3 text-xs font-semibold hover:bg-neutral-soft aria-pressed:border-primary aria-pressed:text-primary"
        >
          Căn cứ: Slide {slideIndex >= 0 ? slideIndex + 1 : "?"}
        </button>
      </div>

      {quiz.origin === "MANUAL" && (
        <Field label="Slide căn cứ">
          <select
            className="h-10 w-full rounded-input border border-border bg-surface px-3"
            value={draft.sourceSlideId}
            onChange={(e) => {
              set({ sourceSlideId: e.target.value });
              onFocusSlide(e.target.value);
            }}
          >
            {slides.map((s, i) => (
              <option key={s.id} value={s.id}>
                Slide {i + 1}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label="Câu hỏi">
        <Textarea rows={2} value={draft.question} onChange={(e) => set({ question: e.target.value })} />
      </Field>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1 text-sm font-semibold">Đáp án (chọn một đáp án đúng)</legend>
        {draft.options.map((o, i) => (
          <div key={o.id} className="flex items-center gap-2">
            <input
              type="radio"
              name={`correct-${quiz.id}`}
              checked={draft.correctOptionId === o.id}
              onChange={() => set({ correctOptionId: o.id })}
              aria-label={`Đáp án ${optionLetter(i)} là đáp án đúng`}
              className="size-5 shrink-0 accent-success"
            />
            <span className="w-4 font-mono text-sm font-bold">{optionLetter(i)}</span>
            <Input aria-label={`Nội dung đáp án ${optionLetter(i)}`} value={o.text} onChange={(e) => setOption(o.id, e.target.value)} />
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Xóa đáp án ${optionLetter(i)}`}
              disabled={draft.options.length <= MIN_QUIZ_OPTIONS}
              onClick={() => removeOption(o.id)}
              className="px-2"
            >
              <X aria-hidden />
            </Button>
          </div>
        ))}
        <Button size="sm" className="self-start" disabled={draft.options.length >= MAX_QUIZ_OPTIONS} onClick={addOption}>
          <Plus aria-hidden /> Thêm đáp án
        </Button>
      </fieldset>

      <Field label="Giải thích ngắn (hiện khi công bố kết quả)">
        <Textarea rows={2} value={draft.explanation} onChange={(e) => set({ explanation: e.target.value })} />
      </Field>

      {error && (
        <p role="alert" className="m-0 text-sm text-danger">
          {typeof error === "string" ? error : errorText(error)}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {quiz.status === "DRAFT" ? (
          <>
            <Button variant="primary" loading={approve.isPending} disabled={busy} onClick={submit}>
              Duyệt
            </Button>
            <Button loading={update.isPending} disabled={busy || !dirty} onClick={() => update.mutate(draft)}>
              Lưu nháp
            </Button>
          </>
        ) : (
          <Button variant="primary" loading={approve.isPending} disabled={busy || !dirty} onClick={submit}>
            Lưu thay đổi
          </Button>
        )}
        {quiz.origin === "AI" && (
          <Button disabled={busy} onClick={() => regenerate.mutate(quiz.id)}>
            Tạo lại
          </Button>
        )}
        <Button variant="danger" disabled={busy} onClick={() => setConfirmDelete(true)} className="ml-auto">
          Xóa
        </Button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Xóa quiz?"
        description="Quiz sẽ bị xóa khỏi ngân hàng của bài giảng. Không hoàn tác được."
        confirmLabel="Xóa quiz"
        loading={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(quiz.id, { onSettled: () => setConfirmDelete(false) })}
      />
    </Card>
  );
}
