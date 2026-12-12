import type { DraftDeck, DraftSlide } from "@slides/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, Card, Checkbox, Field, Input } from "@/design-system";
import { decksKey } from "@/features/deck/queries";
import { SourceBadge } from "@/features/deck/SourceBadge";
import { contentProblem, SlideForm } from "@/features/editor/SlideForm";
import { SlideRenderer } from "@/features/slides/SlideRenderer";
import { errorText } from "@/lib/errors";
import { createDeckFromDraft } from "@/lib/apiClient";

type Row = DraftSlide & { keep: boolean };

/** H6 · Bản nháp dùng chung cho H3–H5: sửa trực tiếp, bỏ chọn từng slide. */
export function DraftPreview({ initial, onDiscard }: { initial: DraftDeck; onDiscard: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = useState(initial.title);
  const [rows, setRows] = useState<Row[]>(() => initial.slides.map((s) => ({ ...s, keep: true })));

  const create = useMutation({
    mutationFn: () =>
      createDeckFromDraft(
        { title, source: initial.source, slides: rows.map(({ content, notes }) => ({ content, notes })) },
        rows.flatMap((r, i) => (r.keep ? [i] : [])),
      ),
    onSuccess: ({ id }) => {
      void qc.invalidateQueries({ queryKey: decksKey });
      navigate(`/p/${id}/edit`);
    },
  });

  const kept = rows.filter((r) => r.keep);
  const invalid = !title.trim() || kept.some((r) => contentProblem(r.content));
  const update = (i: number, patch: Partial<Row>) => setRows((cur) => cur.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-2xl font-bold">Bản nháp</h1>
        <SourceBadge source={initial.source} />
      </div>
      <Field label="Tên bài giảng" error={title.trim() ? undefined : "Nhập tên bài giảng"}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} className="max-w-xl" />
      </Field>

      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((row, i) => (
          <li key={i}>
            <Card className={`grid gap-4 p-4 md:grid-cols-[auto_240px_minmax(0,1fr)] ${row.keep ? "" : "opacity-60"}`}>
              <Checkbox
                checked={row.keep}
                onChange={(e) => update(i, { keep: e.target.checked })}
                aria-label={`Giữ slide ${i + 1}`}
              />
              <div className="flex flex-col gap-1">
                <span className="font-mono text-xs text-ink-muted">Slide {i + 1}</span>
                <SlideRenderer size="thumb" content={row.content} />
              </div>
              <SlideForm compact disabled={!row.keep} content={row.content} onChange={(content) => update(i, { content: content as DraftSlide["content"] })} />
            </Card>
          </li>
        ))}
      </ol>

      {create.isError && (
        <p role="alert" className="m-0 text-sm text-danger">
          {errorText(create.error)}
        </p>
      )}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-border bg-bg py-3">
        <span className="text-sm text-ink-muted">
          Giữ {kept.length}/{rows.length} slide
        </span>
        <div className="ml-auto flex gap-2">
          <Button onClick={onDiscard}>Bỏ bản nháp</Button>
          <Button variant="primary" loading={create.isPending} disabled={kept.length === 0 || invalid} onClick={() => create.mutate()}>
            Dùng bộ slide này
          </Button>
        </div>
      </div>
    </section>
  );
}
