import { useEffect } from "react";
import { connectProjector } from "@/lib/socketClient";
import { useProjectorStore } from "../stores/projectorStore";

/** Kết nối Máy chiếu (chỉ đọc) bằng projectorToken trong URL. */
export function useProjectorSession(sessionId: string | undefined, token: string | null) {
  useEffect(() => {
    const store = useProjectorStore.getState();
    store.reset();
    if (!sessionId || !token) {
      store.setError({ ok: false, code: "UNAUTHORIZED" });
      return;
    }
    const conn = connectProjector(sessionId, token, {
      onView: store.setView,
      onConnection: store.setConnection,
      onError: store.setError,
    });
    return conn.disconnect;
  }, [sessionId, token]);
}
