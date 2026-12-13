import type { ApiResult } from "@slides/shared";
import { MAX_QUESTION_CHARS } from "@slides/shared";
import { CircleCheck, Clock } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button, Sheet } from "@/design-system";
import { messageFor } from "@/lib/errors";
import { cn } from "@/lib/utils";

type QuestionSheetProps = {
  open: boolean;
  onClose: () => void;
  /** epoch ms được gửi câu tiếp theo (server tính, 20 giây/câu). */
  cooldownUntil: number | null;
  onSubmit: (text: string) => Promise<ApiResult<null>>;
};

function useSecondsLeft(until: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until || until <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}

/** S4 · Đặt câu hỏi: tối đa 300 ký tự, mỗi 20 giây một câu. */
export function QuestionSheet({ open, onClose, cooldownUntil, onSubmit }: QuestionSheetProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const secondsLeft = useSecondsLeft(cooldownUntil);
  const fieldId = useId();
  const counterId = useId();

  const length = text.trim().length;
  const tooLong = length > MAX_QUESTION_CHARS;

  const submit = async () => {
    setSending(true);
    setError(null);
    const result = await onSubmit(text);
    setSending(false);
    if (result.ok) {
      setText("");
      setSent(true);
    } else setError(result.message ?? messageFor(result.code));
  };

  return (
    <Sheet open={open} onClose={onClose} title="Đặt câu hỏi">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label htmlFor={fieldId} className="text-sm text-ink-muted">
          Câu hỏi được gửi ẩn danh tới giảng viên. Giảng viên có thể chiếu câu hỏi lên màn hình.
        </label>
        <textarea
          id={fieldId}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setSent(false);
          }}
          rows={4}
          aria-describedby={counterId}
          aria-invalid={tooLong || undefined}
          placeholder="Ví dụ: Nếu hai người bấm cùng lúc thì sao?"
          className={cn(
            "w-full resize-none rounded-input border bg-surface px-3 py-2 text-base outline-none focus-visible:outline-2 focus-visible:outline-primary",
            tooLong ? "border-danger" : "border-border",
          )}
        />
        <div className="flex items-center justify-between gap-2 text-sm" id={counterId}>
          <span className={cn("font-mono tabular-nums", tooLong ? "font-semibold text-danger" : "text-ink-muted")}>
            {length}/{MAX_QUESTION_CHARS}
            {tooLong && " · quá giới hạn"}
          </span>
          {secondsLeft > 0 && (
            <span className="inline-flex items-center gap-1 text-pending-ink">
              <Clock aria-hidden className="size-4" /> Gửi tiếp sau {secondsLeft}s
            </span>
          )}
        </div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={sending}
          disabled={length === 0 || tooLong || secondsLeft > 0}
        >
          Gửi câu hỏi
        </Button>
        {sent && (
          <p role="status" className="m-0 flex items-center gap-2 text-sm font-medium text-success">
            <CircleCheck aria-hidden className="size-4" /> Đã gửi câu hỏi tới giảng viên
          </p>
        )}
        {error && (
          <p role="alert" className="m-0 text-sm font-medium text-danger">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}
