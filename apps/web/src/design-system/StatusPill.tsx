import {
  Check,
  CircleCheck,
  CircleDot,
  Clock,
  EyeOff,
  Lock,
  Megaphone,
  Radio,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type Tone = "live" | "private" | "pending" | "success" | "danger" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  live: "bg-live-soft text-live",
  private: "bg-private-soft text-private",
  pending: "bg-pending-soft text-pending-ink",
  success: "bg-success-soft text-success",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-neutral-soft text-ink-muted",
};

type StatusDef = { label: string; tone: Tone; Icon: LucideIcon };

/** Bộ trạng thái dùng chung (§3) → nhãn tiếng Việt + màu + icon. */
export const STATUS_DEFS = {
  // Phiên
  LIVE: { label: "LIVE", tone: "live", Icon: Radio },
  ENDED: { label: "Đã kết thúc", tone: "neutral", Icon: Check },
  // Quiz (trước buổi học)
  DRAFT: { label: "Nháp AI", tone: "pending", Icon: Sparkles },
  APPROVED: { label: "Đã duyệt", tone: "success", Icon: CircleCheck },
  // QuizRun (trong buổi học) — OPEN/REVEALED đang hiện trước lớp nên dùng tone live
  OPEN: { label: "Đang mở", tone: "live", Icon: CircleDot },
  CLOSED: { label: "Đã đóng", tone: "neutral", Icon: Lock },
  REVEALED: { label: "Đã công bố", tone: "live", Icon: Megaphone },
  // Câu hỏi
  PENDING: { label: "Chờ", tone: "pending", Icon: Clock },
  SHOWN: { label: "Đang chiếu", tone: "live", Icon: Radio },
  ANSWERED: { label: "Đã trả lời", tone: "success", Icon: Check },
  HIDDEN: { label: "Ẩn", tone: "neutral", Icon: EyeOff },
} satisfies Record<string, StatusDef>;

export type KnownStatus = keyof typeof STATUS_DEFS;

type StatusPillProps = {
  status: KnownStatus;
  /** Ghi đè nhãn mặc định (ví dụ "Từ PPTX"). */
  label?: string;
  className?: string;
};

/** Pill trạng thái: luôn có icon + chữ, không chỉ thể hiện bằng màu. */
export function StatusPill({ status, label, className }: StatusPillProps) {
  const def: StatusDef = STATUS_DEFS[status];
  const { Icon } = def;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-pill px-2.5 text-xs font-semibold",
        TONE_CLASS[def.tone],
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {label ?? def.label}
    </span>
  );
}
