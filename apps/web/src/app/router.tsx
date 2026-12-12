import type { ComponentType } from "react";
import { createBrowserRouter, type RouteObject } from "react-router";
import NotFoundPage from "@/pages/NotFoundPage";

/**
 * 3 nhánh route tải lười, tách theo vai trò (bất biến #4):
 *   Host      — HostLayout (soạn bài) + PresenterLayout (bàn điều khiển)
 *   Projector — ProjectorLayout
 *   Student   — StudentLayout
 * Mỗi layout và mỗi trang là một chunk riêng; trang của vai trò này
 * không bao giờ nằm trong bundle tải ban đầu của vai trò khác.
 */

type Module = { default: ComponentType };
const lazyComponent = (load: () => Promise<Module>) => async () => ({
  Component: (await load()).default,
});

const hostBranch: RouteObject = {
  id: "host",
  lazy: lazyComponent(() => import("./layouts/HostLayout")),
  children: [
    { path: "/login", lazy: lazyComponent(() => import("@/pages/host/LoginPage")) },
    { path: "/", lazy: lazyComponent(() => import("@/pages/host/DashboardPage")) },
    { path: "/new/idea", lazy: lazyComponent(() => import("@/pages/host/NewFromIdeaPage")) },
    { path: "/new/paste", lazy: lazyComponent(() => import("@/pages/host/NewFromPastePage")) },
    { path: "/new/pptx", lazy: lazyComponent(() => import("@/pages/host/NewFromPptxPage")) },
    { path: "/p/:id/edit", lazy: lazyComponent(() => import("@/pages/host/EditorPage")) },
    { path: "/p/:id/quizzes", lazy: lazyComponent(() => import("@/pages/host/QuizBankPage")) },
  ],
};

const presenterBranch: RouteObject = {
  id: "presenter",
  path: "/s/:id/host",
  lazy: lazyComponent(() => import("./layouts/PresenterLayout")),
  children: [{ index: true, lazy: lazyComponent(() => import("@/pages/host/PresenterPage")) }],
};

const projectorBranch: RouteObject = {
  id: "projector",
  path: "/s/:id/projector",
  lazy: lazyComponent(() => import("./layouts/ProjectorLayout")),
  children: [{ index: true, lazy: lazyComponent(() => import("@/pages/projector/ProjectorPage")) }],
};

const studentBranch: RouteObject = {
  id: "student",
  lazy: lazyComponent(() => import("./layouts/StudentLayout")),
  children: [
    { path: "/join", lazy: lazyComponent(() => import("@/pages/student/JoinPage")) },
    { path: "/j/:code", lazy: lazyComponent(() => import("@/pages/student/JoinByCodePage")) },
    { path: "/s/:id/live", lazy: lazyComponent(() => import("@/pages/student/LivePage")) },
  ],
};

/** Trang xem nhanh design system — chỉ có ở môi trường dev, bị loại khỏi bản build. */
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: "/dev/ui", lazy: lazyComponent(() => import("@/pages/dev/DevUiPage")) }]
  : [];

export const router = createBrowserRouter([
  hostBranch,
  presenterBranch,
  projectorBranch,
  studentBranch,
  ...devRoutes,
  { path: "*", Component: NotFoundPage },
]);
