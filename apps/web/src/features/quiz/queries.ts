import type { Quiz } from "@slides/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { decksKey } from "@/features/deck/queries";
import {
  approveQuiz,
  createManualQuiz,
  deleteQuiz,
  generateQuizzes,
  listQuizzes,
  regenerateQuiz,
  updateQuiz,
} from "@/lib/apiClient";

export const quizzesKey = (deckId: string) => ["quizzes", deckId] as const;

export const useQuizzes = (deckId: string) =>
  useQuery({ queryKey: quizzesKey(deckId), queryFn: () => listQuizzes(deckId), staleTime: 0 });

/** Mọi thao tác quiz làm mới danh sách quiz và số đếm ở Dashboard. */
function useQuizMutation<V, R>(deckId: string, fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: quizzesKey(deckId) });
      void qc.invalidateQueries({ queryKey: decksKey });
    },
  });
}

export const useGenerateQuizzes = (deckId: string) =>
  useQuizMutation(deckId, (slideIds: string[]) => generateQuizzes(deckId, slideIds));
export const useCreateManualQuiz = (deckId: string) =>
  useQuizMutation(deckId, (slideId: string) => createManualQuiz(deckId, slideId));
export const useUpdateQuiz = (deckId: string) => useQuizMutation(deckId, (q: Quiz) => updateQuiz(q));
export const useApproveQuiz = (deckId: string) => useQuizMutation(deckId, (q: Quiz) => approveQuiz(q));
export const useRegenerateQuiz = (deckId: string) => useQuizMutation(deckId, (id: string) => regenerateQuiz(id));
export const useDeleteQuiz = (deckId: string) => useQuizMutation(deckId, (id: string) => deleteQuiz(id));
