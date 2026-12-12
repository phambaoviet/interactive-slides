import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Thẻ bề mặt: bo 10px, viền + đổ bóng mức "thẻ". */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-card border border-border bg-surface shadow-card", className)}
      {...props}
    />
  );
}
