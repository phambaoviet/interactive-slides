import type { Slide } from "@slides/shared";
import { SlideRenderer } from "@/features/slides/SlideRenderer";

/** Panel đối chiếu: hiện slide căn cứ của quiz đang xem. */
export function SourceSlidePanel({ slide, index }: { slide: Slide | null; index: number }) {
  return (
    <aside aria-label="Slide căn cứ" className="sticky top-20 flex flex-col gap-2 self-start">
      <h2 className="m-0 text-sm font-semibold">{slide ? `Slide ${index + 1} · căn cứ` : "Slide căn cứ"}</h2>
      {slide ? (
        <>
          <SlideRenderer size="editor" content={slide.content} slideId={slide.id} />
          {slide.notes && <p className="m-0 text-xs text-ink-muted">Bấm chip “Căn cứ: Slide N” trên thẻ quiz để đổi slide đối chiếu.</p>}
        </>
      ) : (
        <p className="m-0 flex aspect-video items-center justify-center rounded-card border border-dashed border-border p-4 text-center text-sm text-ink-muted">
          Bấm chip “Căn cứ: Slide N” trên một quiz để xem slide đối chiếu.
        </p>
      )}
    </aside>
  );
}
