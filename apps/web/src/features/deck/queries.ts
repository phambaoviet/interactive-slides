import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createBlankDeck, deleteDeck, getDeck, listDecks } from "@/lib/apiClient";

export const decksKey = ["decks"] as const;
export const deckKey = (id: string) => ["deck", id] as const;

export const useDecks = () => useQuery({ queryKey: decksKey, queryFn: listDecks, staleTime: 0 });

export const useDeck = (id: string | undefined) =>
  useQuery({ queryKey: deckKey(id ?? ""), queryFn: () => getDeck(id ?? ""), enabled: !!id, staleTime: 0, retry: false });

export function useCreateBlankDeck() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createBlankDeck,
    onSuccess: () => qc.invalidateQueries({ queryKey: decksKey }),
  });
}

export function useDeleteDeck() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteDeck,
    onSuccess: (_data, deckId) => {
      qc.removeQueries({ queryKey: deckKey(deckId) });
      qc.removeQueries({ queryKey: ["quizzes", deckId] });
    },
    // Làm mới cả khi lỗi (ví dụ bài vừa chuyển sang LIVE ở tab khác).
    onSettled: () => qc.invalidateQueries({ queryKey: decksKey }),
  });
}
