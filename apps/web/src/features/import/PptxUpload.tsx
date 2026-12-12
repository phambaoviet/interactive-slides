import { MAX_PPTX_BYTES } from "@slides/shared";
import { FileUp } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { Button, Card } from "@/design-system";
import { messageFor } from "@/lib/errors";
import { cn } from "@/lib/utils";

/** H5 · Chọn hoặc kéo thả tệp .pptx (≤ 10 MB). Kiểm tra ở client trước khi gửi. */
export function PptxUpload({ onFile }: { onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const accept = (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pptx")) return setError(messageFor("PPTX_INVALID"));
    if (file.size > MAX_PPTX_BYTES) return setError(messageFor("PPTX_TOO_LARGE"));
    setError(null);
    onFile(file);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    accept(e.dataTransfer.files[0]);
  };

  return (
    <Card className="flex max-w-xl flex-col gap-3 p-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center gap-3 rounded-card border-2 border-dashed p-8 text-center transition-colors duration-[var(--dur-fade)]",
          over ? "border-primary bg-neutral-soft" : "border-border",
        )}
      >
        <FileUp aria-hidden className="size-8 text-primary" />
        <p className="m-0 font-semibold">Kéo thả tệp .pptx vào đây</p>
        <Button variant="primary" onClick={() => input.current?.click()}>
          Chọn tệp
        </Button>
        <input
          ref={input}
          type="file"
          accept=".pptx"
          hidden
          aria-label="Chọn tệp .pptx"
          onChange={(e) => {
            accept(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <p className="m-0 text-xs text-ink-muted">Tối đa 10 MB. Chỉ nhập văn bản; bỏ qua ảnh, bảng, hiệu ứng.</p>
      </div>
      {error && (
        <p role="alert" className="m-0 text-sm text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
