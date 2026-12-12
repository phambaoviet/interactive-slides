import { Presentation } from "lucide-react";
import { Link, Outlet } from "react-router";

/** Khung chung cho các màn soạn bài của Giảng viên (H1–H8). */
export function HostLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="sticky top-0 z-10 border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-6">
          <Link to="/" className="inline-flex items-center gap-2 font-semibold text-ink no-underline">
            <Presentation className="size-5 text-primary" aria-hidden />
            Trình chiếu tương tác
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}

export default HostLayout;
