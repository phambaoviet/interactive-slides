import { X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { useModalDialog } from "./Dialog";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Dòng phụ cạnh tiêu đề, ví dụ trạng thái quiz. */
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** Bảng trượt từ đáy màn hình cho điện thoại (Quiz, Đặt câu hỏi). Chỉ fade, không trượt. */
export function Sheet({ open, onClose, title, meta, children, className }: SheetProps) {
  const ref = useModalDialog(open, onClose);
  const titleId = useId();
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(
        "mx-auto mb-0 mt-auto max-h-[90dvh] w-full max-w-[480px] animate-fade-in overflow-y-auto rounded-t-card border-0 bg-surface p-0 text-ink shadow-overlay backdrop:bg-ink/40",
        className,
      )}
    >
      <div className="flex flex-col gap-4 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-4">
        <div className="flex items-center gap-2">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <h2 id={titleId} className="m-0 text-lg font-semibold">
              {title}
            </h2>
            {meta}
          </div>
          <Button variant="ghost" onClick={onClose} aria-label="Đóng" className="size-12 px-0">
            <X aria-hidden />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
