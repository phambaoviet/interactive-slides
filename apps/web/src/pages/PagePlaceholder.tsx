import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PagePlaceholderProps = {
  /** Mã màn hình theo docs/ui-ux-spec.md §2, ví dụ "H2". */
  screen: string;
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
};

/** Khung tạm cho các màn chưa triển khai ở Giai đoạn 1. */
export function PagePlaceholder({ screen, title, description, children, className }: PagePlaceholderProps) {
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      <p className="m-0 font-mono text-xs font-bold text-ink-muted">{screen}</p>
      <h1 className="m-0 text-2xl font-bold">{title}</h1>
      <p className="m-0 max-w-prose text-ink-muted">{description}</p>
      {children}
    </section>
  );
}
