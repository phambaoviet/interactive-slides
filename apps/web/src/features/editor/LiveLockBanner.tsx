import { Radio } from "lucide-react";
import { Link } from "react-router";
import { Button, StatusPill } from "@/design-system";

/** Khóa sửa slide khi phiên đang LIVE (chỉ còn sửa được quiz). */
export function LiveLockBanner({ sessionId }: { sessionId: string }) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-card border border-live/40 bg-live-soft px-4 py-3">
      <StatusPill status="LIVE" />
      <span className="flex-1 font-semibold">Đang trình chiếu — chỉ sửa được quiz</span>
      <Button variant="primary" size="sm" asChild>
        <Link to={`/s/${sessionId}/host`} className="no-underline">
          <Radio aria-hidden /> Quay lại phiên
        </Link>
      </Button>
    </div>
  );
}
