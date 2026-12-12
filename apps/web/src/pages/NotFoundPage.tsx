import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-3 px-6">
      <p className="m-0 font-mono text-sm font-bold text-ink-muted">404</p>
      <h1 className="m-0 text-2xl font-bold">Không tìm thấy trang</h1>
      <p className="m-0 text-ink-muted">Đường dẫn không tồn tại hoặc phiên đã kết thúc.</p>
      <Link to="/join" className="font-medium text-primary">
        Vào lớp bằng mã
      </Link>
    </main>
  );
}
