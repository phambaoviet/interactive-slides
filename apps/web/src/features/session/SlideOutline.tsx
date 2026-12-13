import type { PublicSlide } from "@slides/shared";
import { Check, Circle, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { slideTitle } from "@/features/slides/slideTitle";

type SlideOutlineProps = {
  slides: readonly PublicSlide[];
  currentSlideId: string;
  publishedSlideIds: readonly string[];
  onSelect: (slideId: string) => void;
  disabled?: boolean;
};

/** Dàn ý H9: ✓ đã chiếu · ▶ đang chiếu · ○ chưa chiếu. Bấm để nhảy tới slide. */
export function SlideOutline({ slides, currentSlideId, publishedSlideIds, onSelect, disabled }: SlideOutlineProps) {
  return (
    <nav aria-label="Dàn ý bài giảng">
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {slides.map((slide) => {
          const current = slide.id === currentSlideId;
          const published = publishedSlideIds.includes(slide.id);
          const state = current ? "đang chiếu" : published ? "đã chiếu" : "chưa chiếu";
          const Icon = current ? Play : published ? Check : Circle;
          return (
            <li key={slide.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(slide.id)}
                aria-current={current ? "true" : undefined}
                aria-label={`Slide ${slide.order + 1}: ${slideTitle(slide.content)} (${state})`}
                className={cn(
                  "flex min-h-11 w-full items-center gap-2 rounded-input px-2 text-left text-sm transition-colors duration-[var(--dur-fade)]",
                  current ? "bg-live-soft font-semibold text-ink" : "text-ink-muted hover:bg-neutral-soft hover:text-ink",
                  "disabled:pointer-events-none disabled:opacity-60",
                )}
              >
                <span className="w-5 shrink-0 text-right font-mono text-xs tabular-nums">{slide.order + 1}</span>
                <Icon
                  aria-hidden
                  className={cn(
                    "size-3.5 shrink-0",
                    current && "fill-live text-live",
                    !current && published && "text-success",
                  )}
                />
                <span className="line-clamp-2">{slideTitle(slide.content)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
