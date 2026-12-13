import { History } from "lucide-react";
import { Button } from "@/design-system";

type ViewerModeBannerProps = {
  viewingIndex: number;
  lectureIndex: number;
  onBack: () => void;
};

/** S2 · chế độ Xem lại: nhắc sinh viên lớp đang ở đâu và cho quay về bài giảng. */
export function ViewerModeBanner({ viewingIndex, lectureIndex, onBack }: ViewerModeBannerProps) {
  return (
    <div role="status" className="flex animate-fade-in items-center gap-3 bg-pending-soft px-4 py-2 text-pending-ink">
      <History className="size-5 shrink-0" aria-hidden />
      <p className="m-0 flex-1 text-sm leading-tight">
        <span className="font-semibold">Bạn đang xem slide {viewingIndex + 1}</span>
        <br />
        Lớp đang ở slide {lectureIndex + 1}
      </p>
      <Button variant="primary" size="lg" onClick={onBack}>
        Về bài giảng
      </Button>
    </div>
  );
}
