import { Outlet } from "react-router";

/** Điện thoại sinh viên: mobile-first (thiết kế ở 360px), vùng chạm ≥48px. */
export function StudentLayout() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-bg">
      <Outlet />
    </div>
  );
}

export default StudentLayout;
