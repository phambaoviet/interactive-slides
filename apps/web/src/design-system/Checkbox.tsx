import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Ô tích native, bọc vùng chạm 44px. `aria-label` bắt buộc khi không có chữ đi kèm. */
export const Checkbox = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "type">>(function Checkbox(
  { className, ...props },
  ref,
) {
  return (
    <span className="inline-flex size-11 shrink-0 items-center justify-center">
      <input ref={ref} type="checkbox" className={cn("size-5 cursor-pointer accent-primary", className)} {...props} />
    </span>
  );
});
