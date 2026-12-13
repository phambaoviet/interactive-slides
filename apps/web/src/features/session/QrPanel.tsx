import { QRCodeSVG } from "qrcode.react";
import { cn } from "@/lib/utils";

type QrPanelProps = {
  code: string;
  url: string;
  /** compact: hộp thoại trên laptop · projector: lớp phủ toàn màn chiếu. */
  variant: "compact" | "projector";
  className?: string;
};

const displayUrl = (url: string) => url.replace(/^https?:\/\//, "");

/** Mã QR + mã phòng 6 ký tự để sinh viên vào lớp. */
export function QrPanel({ code, url, variant, className }: QrPanelProps) {
  if (variant === "compact") {
    return (
      <div className={cn("flex flex-col items-center gap-3", className)}>
        <QRCodeSVG value={url} size={220} marginSize={2} title={`QR vào lớp ${code}`} />
        <p className="m-0 font-mono text-2xl font-bold tracking-[0.2em]">{code}</p>
        <p className="m-0 break-all text-center text-sm text-ink-muted">{displayUrl(url)}</p>
      </div>
    );
  }
  return (
    <div className={cn("flex items-center justify-center gap-[6cqw]", className)}>
      <div className="aspect-square w-[34cqw] rounded-card bg-white p-[1.5cqw]">
        <QRCodeSVG value={url} size={512} marginSize={0} className="size-full" title={`QR vào lớp ${code}`} />
      </div>
      <div className="flex flex-col gap-[1.5cqw]">
        <p className="m-0 text-[length:var(--proj-body)] font-semibold">Quét để vào lớp</p>
        <p className="m-0 font-mono text-[length:calc(var(--proj-title)*1.3)] font-bold leading-none tracking-[0.12em]">
          {code}
        </p>
        <p className="m-0 text-[length:calc(var(--proj-body)*0.8)] text-ink-muted">
          hoặc mở <span className="font-semibold text-ink">{displayUrl(url).replace(/\/[^/]+$/, "")}</span> rồi nhập mã
        </p>
      </div>
    </div>
  );
}
