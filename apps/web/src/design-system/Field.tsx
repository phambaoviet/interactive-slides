import { cloneElement, useId, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type FieldProps = {
  label: string;
  hint?: ReactNode;
  error?: ReactNode;
  /** Góc phải của dòng nhãn, ví dụ bộ đếm ký tự. */
  aside?: ReactNode;
  className?: string;
  children: ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>;
};

/** Nhãn + gợi ý + lỗi gắn với một ô nhập bằng id/aria-describedby. */
export function Field({ label, hint, error, aside, className, children }: FieldProps) {
  const id = useId();
  const descId = `${id}-desc`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {aside && <span className="text-xs text-ink-muted">{aside}</span>}
      </div>
      {cloneElement(children, {
        id,
        "aria-describedby": hint || error ? descId : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {(hint || error) && (
        <p id={descId} role={error ? "alert" : undefined} className={cn("m-0 text-xs", error ? "text-danger" : "text-ink-muted")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
