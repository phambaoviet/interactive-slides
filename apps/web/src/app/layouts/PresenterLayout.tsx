import { Outlet } from "react-router";

/**
 * Bàn điều khiển (H9) trên laptop ≥1280px: chiếm trọn màn hình,
 * không có header điều hướng của khu soạn bài.
 */
export function PresenterLayout() {
  return (
    <div className="flex h-dvh min-w-[1280px] flex-col overflow-hidden bg-bg">
      <Outlet />
    </div>
  );
}

export default PresenterLayout;
