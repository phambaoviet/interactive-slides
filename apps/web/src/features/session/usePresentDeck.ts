import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { createSession } from "@/lib/apiClient";
import { errorText } from "@/lib/errors";

type PresentArgs = { deckId: string; liveSessionId?: string | null };

/**
 * "Trình chiếu" một bài giảng: nếu bài đã có phiên LIVE thì quay lại phiên đó,
 * ngược lại tạo phiên mới trên server (lưu `hostToken` một lần) rồi mở Bàn điều khiển.
 */
export function usePresentDeck() {
  const navigate = useNavigate();
  const m = useMutation({
    mutationFn: async ({ deckId, liveSessionId }: PresentArgs) =>
      liveSessionId ?? (await createSession(deckId)).sessionId,
    onSuccess: (sessionId) => navigate(`/s/${sessionId}/host`),
  });
  return {
    present: (deckId: string, liveSessionId?: string | null) => m.mutate({ deckId, liveSessionId }),
    isPending: m.isPending,
    errorMessage: m.isError ? errorText(m.error) : null,
  };
}
