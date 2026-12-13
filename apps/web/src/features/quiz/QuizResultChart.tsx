import type { QuizDistribution, QuizOption } from "@slides/shared";
import { CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { optionLetter } from "./optionLetter";

type QuizResultChartProps = {
  options: readonly QuizOption[];
  distribution: QuizDistribution;
  total: number;
  /** null: không đánh dấu đáp án đúng (ví dụ phân bố trực tiếp khi quiz còn mở). */
  correctOptionId: string | null;
  /** Lựa chọn của chính người xem (điện thoại). */
  mineOptionId?: string | null;
  size: "compact" | "mobile" | "projector";
  className?: string;
};

/**
 * Biểu đồ thanh ngang bằng CSS: không hiệu ứng động, luôn kèm số + % + nhãn chữ
 * (đáp án đúng có icon ✓ và chữ "Đáp án đúng", không chỉ dựa vào màu).
 */
export function QuizResultChart({
  options,
  distribution,
  total,
  correctOptionId,
  mineOptionId,
  size,
  className,
}: QuizResultChartProps) {
  const projector = size === "projector";
  return (
    <ul
      className={cn(
        "m-0 flex list-none flex-col p-0",
        projector ? "gap-[1.6cqw] text-[length:var(--proj-body)]" : "gap-3 text-sm",
        size === "mobile" && "text-base",
        className,
      )}
    >
      {options.map((option, i) => {
        const count = distribution[option.id] ?? 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        const correct = correctOptionId === option.id;
        return (
          <li key={option.id} className="flex flex-col gap-1">
            <div className="flex items-baseline gap-2">
              <span className="font-bold">{optionLetter(i)}</span>
              <span className={cn("flex-1", projector ? "line-clamp-1" : "line-clamp-2")}>{option.text}</span>
              <span className="shrink-0 font-mono font-semibold tabular-nums">
                {count}
                <span className="font-normal text-ink-muted"> · {pct}%</span>
              </span>
            </div>
            <div
              className={cn("w-full overflow-hidden rounded-pill bg-neutral-soft", projector ? "h-[1.4cqw]" : "h-2.5")}
              role="presentation"
            >
              <div
                className={cn("h-full rounded-pill", correct ? "bg-success" : "bg-ink-muted")}
                style={{ width: `${pct}%` }}
              />
            </div>
            {(correct || mineOptionId === option.id) && (
              <p className={cn("m-0 flex flex-wrap gap-x-3 font-semibold", projector ? "text-[0.7em]" : "text-xs")}>
                {correct && (
                  <span className="inline-flex items-center gap-1 text-success">
                    <CircleCheck aria-hidden className="size-[1.2em]" /> Đáp án đúng
                  </span>
                )}
                {mineOptionId === option.id && <span className="text-ink-muted">Bạn đã chọn</span>}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
