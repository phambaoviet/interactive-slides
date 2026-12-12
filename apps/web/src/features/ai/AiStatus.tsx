import { TriangleAlert } from "lucide-react";
import { Button, Card, Skeleton, Spinner } from "@/design-system";

/** Đang tạo: thông điệp rõ ràng, không dùng phần trăm giả. */
export function AiGenerating({ message }: { message: string }) {
  return (
    <Card className="flex flex-col gap-4 p-6" aria-busy>
      <p role="status" className="m-0 inline-flex items-center gap-2 font-semibold">
        <Spinner className="size-5 text-primary" />
        {message}
      </p>
      <div className="flex flex-col gap-3" aria-hidden>
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    </Card>
  );
}

/** Lỗi AI/nhập tệp: thông báo tiếng Việt + Thử lại + Sửa yêu cầu. */
export function AiError({ message, onRetry, onEdit }: { message: string; onRetry: () => void; onEdit: () => void }) {
  return (
    <Card role="alert" className="flex flex-col gap-3 border-danger/40 p-6">
      <p className="m-0 inline-flex items-center gap-2 font-semibold text-danger">
        <TriangleAlert aria-hidden className="size-5" />
        {message}
      </p>
      <div className="flex gap-2">
        <Button variant="primary" onClick={onRetry}>
          Thử lại
        </Button>
        <Button onClick={onEdit}>Sửa yêu cầu</Button>
      </div>
    </Card>
  );
}
