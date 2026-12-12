import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Tone } from "./StatusPill";

const TONE_CLASS: Record<Tone, string> = {
  live: "bg-live text-white",
  private: "bg-private text-white",
  pending: "bg-pending-ink text-white",
  success: "bg-success text-white",
  danger: "bg-danger text-white",
  neutral: "bg-neutral-soft text-ink-muted",
};

type BadgeProps = {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  /** Nhãn đầy đủ cho trình đọc màn hình, ví dụ "3 câu hỏi đang chờ". */
  label?: string;
};

/** Badge đếm nhỏ dạng pill (ví dụ số câu hỏi đang chờ). */
export function Badge({ tone = "neutral", children, className, label }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-pill px-1.5 text-xs font-semibold tabular-nums",
        TONE_CLASS[tone],
        className,
      )}
    >
      <span aria-hidden={label ? true : undefined}>{children}</span>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
