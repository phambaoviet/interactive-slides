import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const fieldClass =
  "w-full rounded-input border border-border bg-surface px-3 text-ink placeholder:text-ink-muted/70 transition-colors duration-[var(--dur-fade)] focus-visible:border-primary disabled:cursor-not-allowed disabled:bg-neutral-soft aria-[invalid=true]:border-danger";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(fieldClass, "h-10", className)} {...props} />;
});
