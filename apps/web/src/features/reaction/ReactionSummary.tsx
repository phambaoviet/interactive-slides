import type { PublicSlide, ReactionCounts } from "@slides/shared";
import { HelpCircle, ThumbsUp } from "lucide-react";

type ReactionSummaryProps = {
  slides: readonly PublicSlide[];
  currentSlideId: string;
  publishedSlideIds: readonly string[];
  reactionsBySlide: Record<string, ReactionCounts>;
};

const EMPTY: ReactionCounts = { understood: 0, confused: 0 };

/** Tab Biểu cảm ở H9: số 👍/❓ của slide hiện tại + dải nhỏ theo từng slide đã chiếu. */
export function ReactionSummary({ slides, currentSlideId, publishedSlideIds, reactionsBySlide }: ReactionSummaryProps) {
  const current = reactionsBySlide[currentSlideId] ?? EMPTY;
  const shown = slides.filter((s) => publishedSlideIds.includes(s.id));
  const max = Math.max(1, ...shown.map((s) => {
    const c = reactionsBySlide[s.id] ?? EMPTY;
    return c.understood + c.confused;
  }));
  const currentOrder = slides.find((s) => s.id === currentSlideId)?.order ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="reaction-current" className="flex flex-col gap-2">
        <h3 id="reaction-current" className="m-0 text-sm font-semibold text-ink-muted">
          Slide hiện tại ({currentOrder + 1})
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1 rounded-card bg-success-soft p-3 text-success">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium">
              <ThumbsUp aria-hidden className="size-4" /> Em hiểu
            </span>
            <span className="font-mono text-2xl font-bold tabular-nums">{current.understood}</span>
          </div>
          <div className="flex flex-col gap-1 rounded-card bg-pending-soft p-3 text-pending-ink">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium">
              <HelpCircle aria-hidden className="size-4" /> Em chưa rõ
            </span>
            <span className="font-mono text-2xl font-bold tabular-nums">{current.confused}</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="reaction-strip" className="flex flex-col gap-2">
        <h3 id="reaction-strip" className="m-0 text-sm font-semibold text-ink-muted">
          Theo từng slide đã chiếu
        </h3>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {shown.map((slide) => {
            const c = reactionsBySlide[slide.id] ?? EMPTY;
            return (
              <li key={slide.id} className="flex items-center gap-2 text-xs">
                <span className="w-8 shrink-0 font-mono text-ink-muted">S{slide.order + 1}</span>
                <div className="flex h-3 flex-1 overflow-hidden rounded-pill bg-neutral-soft" role="presentation">
                  <div className="h-full bg-success" style={{ width: `${(c.understood / max) * 100}%` }} />
                  <div className="h-full bg-pending" style={{ width: `${(c.confused / max) * 100}%` }} />
                </div>
                <span className="w-16 shrink-0 text-right font-mono tabular-nums">
                  👍{c.understood} ❓{c.confused}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
