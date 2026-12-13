import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/design-system";

type SlideNavProps = {
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  disabled?: boolean;
};

/** [◀ Trước]  4 / 6  [Tiếp ▶] — phím tắt ←/→. */
export function SlideNav({ index, total, onPrev, onNext, disabled }: SlideNavProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Button onClick={onPrev} disabled={disabled || index <= 0} aria-keyshortcuts="ArrowLeft" className="min-h-11">
        <ChevronLeft aria-hidden /> Trước
      </Button>
      <p className="m-0 font-mono text-sm tabular-nums text-ink-muted" aria-live="polite">
        <span className="font-bold text-ink">{index + 1}</span> / {total}
      </p>
      <Button
        variant="primary"
        onClick={onNext}
        disabled={disabled || index >= total - 1}
        aria-keyshortcuts="ArrowRight"
        className="min-h-11"
      >
        Tiếp <ChevronRight aria-hidden />
      </Button>
    </div>
  );
}
