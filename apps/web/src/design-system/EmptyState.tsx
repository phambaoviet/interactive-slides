import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EmptyStateProps = { icon?: LucideIcon; title: string; description?: ReactNode; children?: ReactNode; className?: string };

export function EmptyState({ icon: Icon, title, description, children, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-2 rounded-card border border-dashed border-border bg-surface p-8 text-center", className)}>
      {Icon && <Icon aria-hidden className="size-8 text-ink-muted" />}
      <h3 className="m-0 text-base font-semibold">{title}</h3>
      {description && <p className="m-0 max-w-prose text-sm text-ink-muted">{description}</p>}
      {children}
    </div>
  );
}
