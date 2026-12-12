import { MAX_SLIDE_COUNT, MIN_SLIDE_COUNT, type IdeaRequest } from "@slides/shared";
import { Minus, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, Card, Field, Input } from "@/design-system";

export function IdeaForm({ initial, onSubmit }: { initial?: IdeaRequest; onSubmit: (req: IdeaRequest) => void }) {
  const [topic, setTopic] = useState(initial?.topic ?? "");
  const [audience, setAudience] = useState(initial?.audience ?? "");
  const [count, setCount] = useState(initial?.slideCount ?? 6);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (topic.trim()) onSubmit({ topic: topic.trim(), audience: audience.trim(), slideCount: count });
  };

  return (
    <form onSubmit={submit}>
      <Card className="flex max-w-xl flex-col gap-4 p-6">
        <Field label="Chủ đề" hint="Ví dụ: Xử lý tranh chấp khi đặt vé xem phim">
          <Input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={200} required />
        </Field>
        <Field label="Đối tượng học">
          <Input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Sinh viên năm 3 CNTT" maxLength={200} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span id="count-label" className="text-sm font-semibold">
            Số slide
          </span>
          <div role="group" aria-labelledby="count-label" className="inline-flex items-center gap-2">
            <Button aria-label="Giảm số slide" disabled={count <= MIN_SLIDE_COUNT} onClick={() => setCount((c) => c - 1)}>
              <Minus aria-hidden />
            </Button>
            <output className="w-10 text-center font-mono text-lg font-bold tabular-nums">{count}</output>
            <Button aria-label="Tăng số slide" disabled={count >= MAX_SLIDE_COUNT} onClick={() => setCount((c) => c + 1)}>
              <Plus aria-hidden />
            </Button>
            <span className="text-xs text-ink-muted">
              {MIN_SLIDE_COUNT}–{MAX_SLIDE_COUNT} slide
            </span>
          </div>
        </div>
        <Button type="submit" variant="primary" disabled={!topic.trim()} className="self-start">
          Tạo bản nháp
        </Button>
      </Card>
    </form>
  );
}
