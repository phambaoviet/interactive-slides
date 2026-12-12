import type { ConnectionStatus } from "@slides/shared";
import { WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Spinner } from "./Spinner";

type ConnectionBannerProps = {
  status: ConnectionStatus;
  className?: string;
};

const MESSAGES: Record<Exclude<ConnectionStatus, "online">, string> = {
  reconnecting: "Đang kết nối lại…",
  offline: "Mất kết nối. Bạn vẫn xem được nội dung đã tải; hệ thống sẽ tự thử lại.",
};

/**
 * Banner trạng thái kết nối: online → đang kết nối lại → mất kết nối.
 * Không chặn thao tác xem; khi online thì không hiện gì.
 */
export function ConnectionBanner({ status, className }: ConnectionBannerProps) {
  return (
    <div role="status" aria-live="polite" className={className}>
      {status !== "online" && (
        <div
          className={cn(
            "flex animate-fade-in items-center gap-2 px-4 py-2 text-sm font-medium",
            status === "reconnecting"
              ? "bg-pending-soft text-pending-ink"
              : "bg-danger-soft text-danger",
          )}
        >
          {status === "reconnecting" ? <Spinner /> : <WifiOff className="size-4" aria-hidden />}
          <span>{MESSAGES[status]}</span>
        </div>
      )}
    </div>
  );
}
