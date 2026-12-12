import type { Slide } from "@slides/shared";
import { ArrowDown, ArrowUp, GripVertical, Heading1, ListChecks, Plus, TextAlignStart, Trash2, TriangleAlert, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Button, Checkbox } from "@/design-system";
import { slideTitle } from "@/features/slides/slideTitle";
import { cn } from "@/lib/utils";
import { contentProblem } from "./SlideForm";

const TYPE_ICON: Record<Slide["content"]["type"], [LucideIcon, string]> = {
  TITLE: [Heading1, "Tiêu đề"],
  CONTENT: [TextAlignStart, "Nội dung"],
  QUIZ: [ListChecks, "Quiz"],
};

type SlideListProps = {
  slides: readonly Slide[];
  selectedId: string | null;
  checked: readonly string[];
  /** Khóa thêm/xóa/sắp xếp (phiên LIVE). Vẫn chọn và tích được. */
  locked?: boolean;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onAdd: () => void;
  onRemove: (slide: Slide) => void;
  onMove: (from: number, to: number) => void;
};

/** Cột trái H7: danh sách slide, ô tích chọn để tạo quiz, thêm/xóa/sắp xếp. */
export function SlideList({ slides, selectedId, checked, locked, onSelect, onToggle, onAdd, onRemove, onMove }: SlideListProps) {
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <ol aria-label="Danh sách slide" className="m-0 flex list-none flex-col gap-1 p-0">
        {slides.map((slide, i) => {
          const [Icon, typeLabel] = TYPE_ICON[slide.content.type];
          const problem = contentProblem(slide.content);
          const selected = slide.id === selectedId;
          return (
            <li
              key={slide.id}
              draggable={!locked}
              onDragStart={() => setDragFrom(i)}
              onDragOver={(e) => !locked && dragFrom !== null && e.preventDefault()}
              onDrop={() => {
                if (!locked && dragFrom !== null) onMove(dragFrom, i);
                setDragFrom(null);
              }}
              onDragEnd={() => setDragFrom(null)}
              className={cn("flex items-center rounded-input border", selected ? "border-primary bg-neutral-soft" : "border-transparent hover:bg-neutral-soft")}
            >
              <Checkbox
                checked={checked.includes(slide.id)}
                onChange={() => onToggle(slide.id)}
                aria-label={`Chọn slide ${i + 1} để tạo quiz`}
              />
              <button
                type="button"
                onClick={() => onSelect(slide.id)}
                aria-current={selected ? "true" : undefined}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left text-sm"
              >
                <span className="w-4 shrink-0 text-right font-mono text-xs tabular-nums text-ink-muted">{i + 1}</span>
                <Icon aria-hidden className="size-4 shrink-0 text-ink-muted" />
                <span className="sr-only">{typeLabel}:</span>
                <span className={cn("line-clamp-2", selected && "font-semibold")}>{slideTitle(slide.content) || "(chưa có tiêu đề)"}</span>
                {problem && <TriangleAlert aria-label={problem} className="size-4 shrink-0 text-pending-ink" />}
              </button>
              {!locked && (
                <span className="flex shrink-0 items-center pr-1">
                  <GripVertical aria-hidden className="size-4 cursor-grab text-ink-muted" />
                  <span className="flex flex-col">
                    <button type="button" aria-label={`Chuyển slide ${i + 1} lên`} disabled={i === 0} onClick={() => onMove(i, i - 1)} className="rounded-input p-0.5 hover:bg-border disabled:opacity-30">
                      <ArrowUp aria-hidden className="size-3.5" />
                    </button>
                    <button type="button" aria-label={`Chuyển slide ${i + 1} xuống`} disabled={i === slides.length - 1} onClick={() => onMove(i, i + 1)} className="rounded-input p-0.5 hover:bg-border disabled:opacity-30">
                      <ArrowDown aria-hidden className="size-3.5" />
                    </button>
                  </span>
                  <button type="button" aria-label={`Xóa slide ${i + 1}`} disabled={slides.length <= 1} onClick={() => onRemove(slide)} className="ml-1 inline-flex size-8 items-center justify-center rounded-input text-danger hover:bg-danger-soft disabled:opacity-30">
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <Button onClick={onAdd} disabled={locked}>
        <Plus aria-hidden /> Thêm slide
      </Button>
    </div>
  );
}
