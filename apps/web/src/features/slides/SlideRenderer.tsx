import type { SlideContent } from "@slides/shared";
import { MAX_BULLETS } from "@slides/shared";
import { Smartphone } from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * Cỡ hiển thị. Cùng một component cho mọi nơi (bất biến #5):
 * - thumb     : dàn ý / danh sách slide
 * - editor    : xem trước trong Trình soạn thảo
 * - host      : khung "Lớp đang thấy" trên Bàn điều khiển
 * - projector : máy chiếu toàn màn — thang chữ theo vw
 * - mobile    : điện thoại sinh viên — 16:9 là chiều cao tối thiểu, chữ ≥16px
 */
export type SlideRendererSize = "thumb" | "editor" | "host" | "projector" | "mobile";

type SlideRendererProps = {
  /** Chỉ nhận nội dung công khai — không có ghi chú riêng. */
  content: SlideContent;
  /** Dùng làm key để fade khi đổi slide. */
  slideId?: string;
  size: SlideRendererSize;
  className?: string;
};

type Scale = {
  title: string;
  body: string;
  pad: string;
  gap: string;
};

/** cqw = % chiều rộng khung slide → chữ co giãn đúng tỉ lệ ở mọi kích thước. */
const SCALE: Record<SlideRendererSize, Scale> = {
  thumb: { title: "6.5cqw", body: "4cqw", pad: "6cqw", gap: "2.5cqw" },
  editor: { title: "5.2cqw", body: "3cqw", pad: "6cqw", gap: "2cqw" },
  host: { title: "5.2cqw", body: "3cqw", pad: "6cqw", gap: "2cqw" },
  projector: {
    title: "var(--proj-title)",
    body: "var(--proj-body)",
    pad: "clamp(32px, 5vw, 120px)",
    gap: "clamp(12px, 1.6vw, 36px)",
  },
  mobile: {
    title: "clamp(20px, 6.5cqw, 28px)",
    body: "clamp(16px, 4.6cqw, 20px)",
    pad: "20px",
    gap: "12px",
  },
};

export function SlideRenderer({ content, slideId, size, className }: SlideRendererProps) {
  const scale = SCALE[size];
  const isThumb = size === "thumb";
  const Heading = isThumb ? "p" : "h2";

  const vars = {
    "--slide-title": scale.title,
    "--slide-body": scale.body,
    "--slide-pad": scale.pad,
    "--slide-gap": scale.gap,
  } as CSSProperties;

  return (
    <div className={cn("@container w-full", className)} data-slide-size={size}>
      <div
        style={vars}
        className={cn(
          "relative w-full overflow-hidden bg-stage text-stage-ink",
          size === "mobile" ? "min-h-[calc(100cqw*9/16)]" : "aspect-video",
          size === "projector" ? "rounded-none" : "rounded-card border border-border",
          isThumb && "select-none",
        )}
      >
        <div
          key={slideId}
          className={cn(
            "flex animate-fade-in flex-col p-[var(--slide-pad)]",
            size === "mobile" ? "min-h-[calc(100cqw*9/16)]" : "absolute inset-0",
            content.type === "CONTENT" ? "justify-start" : "justify-center",
          )}
        >
          {content.type === "TITLE" && (
            <div className="flex flex-col items-center gap-[var(--slide-gap)] text-center">
              <Heading className="m-0 text-[length:var(--slide-title)] font-bold leading-[1.2] text-balance">
                {content.title}
              </Heading>
              {content.subtitle && (
                <p className="m-0 text-[length:var(--slide-body)] leading-[1.4] text-ink-muted text-balance">
                  {content.subtitle}
                </p>
              )}
            </div>
          )}

          {content.type === "CONTENT" && (
            <div className="flex flex-col gap-[var(--slide-gap)]">
              <Heading className="m-0 text-[length:var(--slide-title)] font-bold leading-[1.2]">
                {content.title}
              </Heading>
              {content.bullets.length > 0 && (
                <ul className="m-0 flex list-none flex-col gap-[calc(var(--slide-gap)*0.6)] p-0">
                  {content.bullets.slice(0, MAX_BULLETS).map((bullet, i) => (
                    <li
                      key={i}
                      className="flex gap-[0.6em] text-[length:var(--slide-body)] leading-[1.35]"
                    >
                      <span
                        aria-hidden
                        className="mt-[0.55em] size-[0.32em] shrink-0 rounded-pill bg-primary"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {content.type === "QUIZ" && (
            <div className="flex flex-col items-center gap-[var(--slide-gap)] text-center">
              <p className="m-0 text-[length:calc(var(--slide-body)*0.75)] font-semibold uppercase tracking-wide text-primary">
                Câu hỏi
              </p>
              <Heading className="m-0 text-[length:var(--slide-title)] font-bold leading-[1.2] text-balance">
                {content.prompt}
              </Heading>
              {!isThumb && (
                <p className="m-0 inline-flex items-center gap-[0.4em] text-[length:var(--slide-body)] text-ink-muted">
                  <Smartphone className="size-[1em]" aria-hidden />
                  Trả lời trên điện thoại
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
