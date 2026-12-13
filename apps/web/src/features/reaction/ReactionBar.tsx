import type { ReactionKind } from "@slides/shared";
import { HelpCircle, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";

type ReactionBarProps = {
  current: ReactionKind | null;
  onToggle: (kind: ReactionKind) => void;
  disabled?: boolean;
};

const ITEMS = [
  {
    kind: "UNDERSTOOD",
    label: "Em hiểu",
    Icon: ThumbsUp,
    on: "border-success bg-success-soft text-success",
  },
  {
    kind: "CONFUSED",
    label: "Em chưa rõ",
    Icon: HelpCircle,
    on: "border-pending bg-pending-soft text-pending-ink",
  },
] as const;

/** S2 · Biểu cảm theo từng slide, dạng bật/tắt; chỉ giữ trạng thái mới nhất. */
export function ReactionBar({ current, onToggle, disabled }: ReactionBarProps) {
  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Biểu cảm cho slide này">
      {ITEMS.map(({ kind, label, Icon, on }) => {
        const pressed = current === kind;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={pressed}
            disabled={disabled}
            onClick={() => onToggle(kind)}
            className={cn(
              "inline-flex min-h-12 items-center justify-center gap-2 rounded-input border-2 px-3 text-base font-medium transition-colors duration-[var(--dur-fade)] disabled:opacity-50",
              pressed ? on : "border-border bg-surface text-ink",
            )}
          >
            <Icon aria-hidden className="size-5" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
