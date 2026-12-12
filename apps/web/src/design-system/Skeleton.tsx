import { cn } from "@/lib/utils";

/** Khối giữ chỗ khi đang tải. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-card bg-neutral-soft", className)} />;
}
