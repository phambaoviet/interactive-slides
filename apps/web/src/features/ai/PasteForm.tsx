import { MAX_PASTE_CHARS } from "@slides/shared";
import { useState, type FormEvent } from "react";
import { Button, Card, Field, Textarea } from "@/design-system";

export function PasteForm({ initial = "", onSubmit }: { initial?: string; onSubmit: (text: string) => void }) {
  const [text, setText] = useState(initial);
  const over = text.length > MAX_PASTE_CHARS;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim() && !over) onSubmit(text.trim());
  };

  return (
    <form onSubmit={submit}>
      <Card className="flex max-w-3xl flex-col gap-4 p-6">
        <Field
          label="Nội dung cần chia slide"
          hint="Tách các phần bằng dòng trống hoặc dòng bắt đầu bằng #. AI sẽ chia thành slide nháp."
          error={over ? `Vượt ${(text.length - MAX_PASTE_CHARS).toLocaleString("vi-VN")} ký tự so với giới hạn.` : undefined}
          aside={
            <span className={over ? "font-semibold text-danger" : ""}>
              {text.length.toLocaleString("vi-VN")}/{MAX_PASTE_CHARS.toLocaleString("vi-VN")}
            </span>
          }
        >
          <Textarea rows={14} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Button type="submit" variant="primary" disabled={!text.trim() || over} className="self-start">
          Tạo bản nháp
        </Button>
      </Card>
    </form>
  );
}
