import { Quote } from "lucide-react";
import { cn } from "@/lib/utils";

type ShownQuestionBannerProps = {
  text: string;
  size: "projector" | "mobile";
  className?: string;
};

/** Câu hỏi được chiếu: dải ở cạnh dưới màn hình (máy chiếu và điện thoại). */
export function ShownQuestionBanner({ text, size, className }: ShownQuestionBannerProps) {
  const projector = size === "projector";
  return (
    <div
      role="status"
      aria-label="Câu hỏi đang được chiếu"
      className={cn(
        "flex animate-fade-in items-start gap-[0.6em] bg-ink text-white",
        projector
          ? "px-[4cqw] py-[1.8cqw] text-[length:calc(var(--proj-body)*0.9)] leading-snug"
          : "px-4 py-3 text-sm",
        className,
      )}
    >
      <Quote aria-hidden className="mt-[0.15em] size-[1.1em] shrink-0 opacity-70" />
      <p className={cn("m-0", projector ? "line-clamp-2" : "line-clamp-3")}>
        {!projector && <span className="mr-1 font-semibold">Câu hỏi đang chiếu:</span>}
        {text}
      </p>
    </div>
  );
}
