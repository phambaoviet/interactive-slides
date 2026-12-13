import { useEffect } from "react";
import { connectHost } from "@/lib/socketClient";
import { useHostStore } from "../stores/hostStore";

/** Kết nối socket của Giảng viên tới server và đẩy HostView vào hostStore. */
export function useHostSession(sessionId: string | undefined) {
  useEffect(() => {
    if (!sessionId) return;
    const store = useHostStore.getState();
    store.reset();
    const conn = connectHost(sessionId, { onView: store.setView, onConnection: store.setConnection, onError: store.setError });
    store.setActions(conn.actions);
    return () => {
      conn.disconnect();
      useHostStore.getState().setActions(null);
    };
  }, [sessionId]);
}
