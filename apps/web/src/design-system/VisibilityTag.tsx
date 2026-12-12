import { Eye, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export type Visibility = "live" | "private";

const CONFIG = {
  live: {
    label: "Lớp đang thấy",
    Icon: Eye,
    className: "text-live",
  },
  private: {
    label: "Chỉ bạn thấy",
    Icon: Lock,
    className: "text-private",
  },
} as const;

type VisibilityTagProps = {
  kind: Visibility;
  /** Ghi thêm ngữ cảnh, ví dụ "Slide 4/6". */
  detail?: string;
  className?: string;
};

/**
 * Nhãn trả lời câu hỏi "Ai đang thấy cái này?" trên laptop giảng viên.
 * Luôn có icon + chữ, không chỉ dựa vào màu.
 */
export function VisibilityTag({ kind, detail, className }: VisibilityTagProps) {
  const { label, Icon, className: tone } = CONFIG[kind];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide",
        tone,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span>{label}</span>
      {detail && (
        <span className="font-medium normal-case tracking-normal text-ink-muted">· {detail}</span>
      )}
    </span>
  );
}
