import type { Question } from "@slides/shared";
import { MessageCircleQuestion } from "lucide-react";
import { runHostAction } from "@/features/session/host/runHostAction";
import { QuestionCard } from "./QuestionCard";

const ORDER: Record<Question["status"], number> = { SHOWN: 0, PENDING: 1, ANSWERED: 2, HIDDEN: 3 };

/** Tab Câu hỏi ở H9: hàng chờ chỉ hiện trên laptop. */
export function QaPanel({ questions, disabled }: { questions: readonly Question[]; disabled?: boolean }) {
  if (questions.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-center text-ink-muted">
        <MessageCircleQuestion aria-hidden className="size-8" />
        <p className="m-0 text-sm">Chưa có câu hỏi nào. Sinh viên gửi câu hỏi từ điện thoại.</p>
      </div>
    );
  }
  const sorted = [...questions].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Câu hỏi của sinh viên">
      {sorted.map((q) => (
        <QuestionCard
          key={q.id}
          question={q}
          disabled={disabled}
          onSetStatus={(status) => runHostAction((a) => a.setQuestionStatus(q.id, status))}
        />
      ))}
    </ul>
  );
}
