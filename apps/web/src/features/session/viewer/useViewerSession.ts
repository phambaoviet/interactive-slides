import { useEffect } from "react";
import { connectViewer } from "@/lib/socketClient";
import { useViewerStore } from "../stores/viewerStore";

/** Kết nối điện thoại Sinh viên bằng deviceToken của tab này. */
export function useViewerSession(sessionId: string | undefined) {
  useEffect(() => {
    if (!sessionId) return;
    const store = useViewerStore.getState();
    store.reset();
    const conn = connectViewer(sessionId, {
      onView: store.setView,
      onConnection: store.setConnection,
      onError: store.setError,
    });
    store.setActions(conn.actions);
    return () => {
      conn.disconnect();
      useViewerStore.getState().setActions(null);
    };
  }, [sessionId]);
}
