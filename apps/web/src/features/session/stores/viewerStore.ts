import type { ApiErr, ConnectionStatus, PublicSlide } from "@slides/shared";
import type { ViewerView } from "@slides/shared/views/viewer";
import { create } from "zustand";
import type { ViewerActions } from "@/lib/socketClient";

/**
 * Store CHỈ dùng trong nhánh Student. Tuyệt đối không import HostView.
 * - follow: luôn theo slide giảng viên đang chiếu
 * - review: sinh viên đang xem lại một slide đã công bố
 */
export type ViewerMode = "follow" | "review";
export type ViewerSheet = "quiz" | "question" | null;

type ViewerState = {
  view: ViewerView | null;
  connection: ConnectionStatus;
  error: ApiErr | null;
  actions: ViewerActions | null;
  mode: ViewerMode;
  /** Slide đang xem khi ở chế độ review (luôn thuộc publishedSlides). */
  reviewSlideId: string | null;
  sheet: ViewerSheet;
  /** Thông báo ngắn khi server từ chối một thao tác (ví dụ thả biểu cảm quá nhanh). */
  notice: string | null;
  setView: (view: ViewerView) => void;
  setConnection: (status: ConnectionStatus) => void;
  setError: (error: ApiErr | null) => void;
  setActions: (actions: ViewerActions | null) => void;
  review: (slideId: string) => void;
  backToLecture: () => void;
  /** ◀ / ▶ trong danh sách slide đã công bố; tới slide đang chiếu thì về chế độ Theo dõi. */
  stepSlide: (delta: 1 | -1) => void;
  openSheet: (sheet: Exclude<ViewerSheet, null>) => void;
  closeSheet: () => void;
  setNotice: (notice: string | null) => void;
  reset: () => void;
};

const INITIAL = {
  view: null,
  connection: "reconnecting",
  error: null,
  actions: null,
  mode: "follow",
  reviewSlideId: null,
  sheet: null,
  notice: null,
} satisfies Partial<ViewerState>;

export const useViewerStore = create<ViewerState>()((set, get) => ({
  ...INITIAL,
  setView: (view) => {
    const { mode, reviewSlideId } = get();
    // Slide đang xem lại không còn hợp lệ (hoặc trùng slide đang chiếu) → về Theo dõi.
    const stillValid =
      reviewSlideId !== null &&
      reviewSlideId !== view.currentSlideId &&
      view.publishedSlides.some((s) => s.id === reviewSlideId);
    if (mode === "review" && !stillValid) set({ view, error: null, mode: "follow", reviewSlideId: null });
    else set({ view, error: null });
  },
  setConnection: (connection) => set({ connection }),
  setError: (error) => set({ error }),
  setActions: (actions) => set({ actions }),
  review: (slideId) => {
    const view = get().view;
    if (!view?.publishedSlides.some((s) => s.id === slideId)) return;
    if (slideId === view.currentSlideId) set({ mode: "follow", reviewSlideId: null });
    else set({ mode: "review", reviewSlideId: slideId });
  },
  backToLecture: () => set({ mode: "follow", reviewSlideId: null }),
  stepSlide: (delta) => {
    const state = get();
    const { prev, next } = neighbours(state);
    const target = delta === 1 ? next : prev;
    if (target) state.review(target.id);
  },
  openSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: null }),
  setNotice: (notice) => set({ notice }),
  reset: () => set(INITIAL),
}));

type ViewingSelection = Pick<ViewerState, "view" | "mode" | "reviewSlideId">;

/** Slide sinh viên đang nhìn: slide đang chiếu (Theo dõi) hoặc slide xem lại. */
export function selectViewingSlide({ view, mode, reviewSlideId }: ViewingSelection): PublicSlide | null {
  if (!view) return null;
  const id = mode === "review" && reviewSlideId ? reviewSlideId : view.currentSlideId;
  return view.publishedSlides.find((s) => s.id === id) ?? null;
}

/** Slide liền trước / liền sau trong danh sách đã công bố. ▶ không bao giờ vượt slide chưa công bố. */
export function neighbours(state: ViewingSelection): { prev: PublicSlide | null; next: PublicSlide | null } {
  const slides = state.view?.publishedSlides ?? [];
  const viewing = selectViewingSlide(state);
  const index = viewing ? slides.findIndex((s) => s.id === viewing.id) : -1;
  if (index < 0) return { prev: null, next: null };
  return { prev: slides[index - 1] ?? null, next: slides[index + 1] ?? null };
}
