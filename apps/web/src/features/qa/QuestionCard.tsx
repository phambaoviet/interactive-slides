import type { Question, QuestionStatus } from "@slides/shared";
import { Check, EyeOff, Radio } from "lucide-react";
import { Button, StatusPill } from "@/design-system";
import { cn } from "@/lib/utils";

type QuestionCardProps = {
  question: Question;
  onSetStatus: (status: QuestionStatus) => void;
  disabled?: boolean;
};

const time = (iso: string) => new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

/** Một câu hỏi của sinh viên: Chờ / Đang chiếu / Đã trả lời / Ẩn. */
export function QuestionCard({ question, onSetStatus, disabled }: QuestionCardProps) {
  const { status } = question;
  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-card border bg-surface p-3",
        status === "SHOWN" ? "border-live" : "border-border",
        status === "HIDDEN" && "opacity-70",
      )}
    >
      <div className="flex items-center gap-2">
        <StatusPill status={status} />
        <span className="text-xs text-ink-muted">{time(question.createdAt)}</span>
      </div>
      <p className="m-0 whitespace-pre-wrap break-words text-sm">{question.text}</p>
      <div className="flex flex-wrap gap-2">
        {status !== "SHOWN" && (
          <Button size="sm" disabled={disabled} onClick={() => onSetStatus("SHOWN")} className="min-h-11">
            <Radio aria-hidden /> Chiếu
          </Button>
        )}
        {status !== "ANSWERED" && (
          <Button size="sm" disabled={disabled} onClick={() => onSetStatus("ANSWERED")} className="min-h-11">
            <Check aria-hidden /> Đã trả lời
          </Button>
        )}
        {status !== "HIDDEN" && (
          <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onSetStatus("HIDDEN")} className="min-h-11">
            <EyeOff aria-hidden /> Ẩn
          </Button>
        )}
      </div>
    </li>
  );
}
