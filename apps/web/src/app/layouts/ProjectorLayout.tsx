import { Outlet } from "react-router";

/**
 * Máy chiếu: không thanh công cụ, không con trỏ.
 * Sân khấu 16:9 được letterbox giữa màn hình.
 */
export function ProjectorLayout() {
  return (
    <div className="fixed inset-0 flex cursor-none items-center justify-center overflow-hidden bg-black">
      <div className="relative aspect-video w-[min(100vw,calc(100dvh*16/9))] bg-stage">
        <Outlet />
      </div>
    </div>
  );
}

export default ProjectorLayout;
