import type { ApiErr, ConnectionStatus } from "@slides/shared";
import type { HostView } from "@slides/shared/views/host";
import { create } from "zustand";
import type { HostActions } from "@/lib/socketClient";

/** Tab ở cột phải Bàn điều khiển (H9). */
export type HostTab = "quiz" | "qa" | "reactions";

/** Store CHỈ dùng trong nhánh Host/Presenter. */
type HostState = {
  view: HostView | null;
  connection: ConnectionStatus;
  error: ApiErr | null;
  actions: HostActions | null;
  activeTab: HostTab;
  /** Thông báo ngắn (lỗi thao tác) hiện ở góc màn hình. */
  notice: string | null;
  setView: (view: HostView) => void;
  setConnection: (status: ConnectionStatus) => void;
  setError: (error: ApiErr | null) => void;
  setActions: (actions: HostActions | null) => void;
  setActiveTab: (tab: HostTab) => void;
  setNotice: (notice: string | null) => void;
  reset: () => void;
};

const INITIAL = {
  view: null,
  connection: "reconnecting",
  error: null,
  actions: null,
  activeTab: "quiz",
  notice: null,
} satisfies Partial<HostState>;

export const useHostStore = create<HostState>()((set) => ({
  ...INITIAL,
  setView: (view) => set({ view, error: null }),
  setConnection: (connection) => set({ connection }),
  setError: (error) => set({ error }),
  setActions: (actions) => set({ actions }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setNotice: (notice) => set({ notice }),
  reset: () => set(INITIAL),
}));
