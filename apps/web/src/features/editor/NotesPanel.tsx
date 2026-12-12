import type { NotesAiAction, SlideContent } from "@slides/shared";
import { useMutation } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { Button, Textarea, VisibilityTag } from "@/design-system";
import { errorText } from "@/lib/errors";
import { aiNotes } from "@/lib/apiClient";

const ACTIONS: ReadonlyArray<{ id: NotesAiAction; label: string }> = [
  { id: "shorten", label: "Rút gọn" },
  { id: "suggest", label: "Gợi ý ghi chú" },
  { id: "rewrite", label: "Viết lại" },
];

type NotesPanelProps = { content: SlideContent; notes: string; onChange: (notes: string) => void; disabled?: boolean };

/** Ghi chú thuyết trình — "Chỉ bạn thấy". Kết quả AI hiện thành đề xuất, không ghi đè ngầm. */
export function NotesPanel({ content, notes, onChange, disabled }: NotesPanelProps) {
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const ai = useMutation({
    mutationFn: (action: NotesAiAction) => aiNotes(content, notes, action),
    onSuccess: setSuggestion,
  });

  return (
    <section aria-label="Ghi chú thuyết trình" className="flex flex-col gap-3 rounded-card border border-private/30 bg-private-soft/50 p-4">
      <VisibilityTag kind="private" detail="ghi chú thuyết trình" />
      <Textarea
        aria-label="Ghi chú thuyết trình"
        rows={8}
        value={notes}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        {ACTIONS.map(({ id, label }) => (
          <Button
            key={id}
            size="sm"
            disabled={disabled || ai.isPending}
            loading={ai.isPending && ai.variables === id}
            onClick={() => {
              setSuggestion(null);
              ai.mutate(id);
            }}
          >
            {ai.isPending && ai.variables === id ? null : <Sparkles aria-hidden />}
            {label}
          </Button>
        ))}
      </div>
      {ai.isPending && <p role="status" className="m-0 text-sm text-ink-muted">AI đang soạn…</p>}
      {ai.isError && (
        <p role="alert" className="m-0 text-sm text-danger">
          {errorText(ai.error)}
        </p>
      )}
      {suggestion && (
        <div className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3">
          <p className="m-0 text-xs font-semibold text-ink-muted">Đề xuất từ AI</p>
          <p className="m-0 whitespace-pre-wrap text-sm">{suggestion}</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                onChange(suggestion);
                setSuggestion(null);
              }}
            >
              Dùng
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSuggestion(null)}>
              Bỏ
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
