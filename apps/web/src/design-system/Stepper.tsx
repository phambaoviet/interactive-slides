import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type StepperStep = {
  /** Khóa ổn định, ví dụ "OPEN". */
  id: string;
  label: string;
};

type StepperProps = {
  steps: readonly StepperStep[];
  /** Chỉ số bước hiện tại (0-based). Các bước trước đó coi là đã xong. */
  current: number;
  className?: string;
  "aria-label"?: string;
};

/**
 * Stepper ngang dùng cho vòng QuizRun: ① Mở ── ② Đóng ── ③ Công bố.
 * Trạng thái thể hiện bằng icon/số + chữ đậm, không chỉ bằng màu.
 */
export function Stepper({ steps, current, className, "aria-label": ariaLabel }: StepperProps) {
  return (
    <ol className={cn("flex items-center gap-2", className)} aria-label={ariaLabel}>
      {steps.map((step, i) => {
        const state = i < current ? "done" : i === current ? "current" : "upcoming";
        return (
          <li
            key={step.id}
            aria-current={state === "current" ? "step" : undefined}
            className={cn(
              "flex items-center gap-1.5 text-sm",
              i > 0 && "flex-1",
              state === "upcoming" ? "text-ink-muted" : "text-ink",
              state === "current" && "font-semibold",
            )}
          >
            {i > 0 && (
              <span
                aria-hidden
                className={cn("mr-0.5 h-px min-w-4 flex-1", i <= current ? "bg-ink" : "bg-border")}
              />
            )}
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-pill text-xs font-semibold",
                state === "done" && "bg-ink text-white",
                state === "current" && "border-2 border-ink text-ink",
                state === "upcoming" && "border border-border text-ink-muted",
              )}
            >
              {state === "done" ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <span className="whitespace-nowrap">
              {step.label}
              {state === "done" && <span className="sr-only"> (đã xong)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
