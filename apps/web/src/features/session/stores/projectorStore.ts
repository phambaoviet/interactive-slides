import type { ApiErr, ConnectionStatus } from "@slides/shared";
import type { ProjectorView } from "@slides/shared/views/projector";
import { create } from "zustand";

/** Store CHỈ dùng trong nhánh Projector — không biết gì về HostView. */
type ProjectorState = {
  view: ProjectorView | null;
  connection: ConnectionStatus;
  error: ApiErr | null;
  setView: (view: ProjectorView) => void;
  setConnection: (status: ConnectionStatus) => void;
  setError: (error: ApiErr | null) => void;
  reset: () => void;
};

export const useProjectorStore = create<ProjectorState>()((set) => ({
  view: null,
  connection: "reconnecting",
  error: null,
  setView: (view) => set({ view, error: null }),
  setConnection: (connection) => set({ connection }),
  setError: (error) => set({ error }),
  reset: () => set({ view: null, connection: "reconnecting", error: null }),
}));
