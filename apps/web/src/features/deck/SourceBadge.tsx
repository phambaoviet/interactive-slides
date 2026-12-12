import type { DeckSource } from "@slides/shared";
import { FileUp, PenLine } from "lucide-react";
import { StatusPill } from "@/design-system";

/** Nhãn nguồn bộ slide: `Nháp AI` / `Từ PPTX` / `Tự soạn`. */
export function SourceBadge({ source }: { source: DeckSource }) {
  if (source === "AI_IDEA" || source === "AI_PASTE") return <StatusPill status="DRAFT" />;
  const [Icon, label] = source === "PPTX" ? [FileUp, "Từ PPTX"] : [PenLine, "Tự soạn"];
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-pill bg-neutral-soft px-2.5 text-xs font-semibold text-ink-muted">
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}
