import type { PublicQuizState } from "@slides/shared/views/projector";
import { CircleCheck, Lock, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { optionLetter } from "./optionLetter";
import { QuizResultChart } from "./QuizResultChart";

/**
 * P1 · Quiz trên máy chiếu. OPEN/CLOSED: chỉ câu hỏi + lựa chọn, KHÔNG có số người nộp
 * hay phân bố (dữ liệu đó cũng không hề được gửi tới máy chiếu). REVEALED: biểu đồ + đáp án + giải thích.
 */
export function QuizProjectorScreen({ quiz, reserveBottom }: { quiz: PublicQuizState; reserveBottom?: boolean }) {
  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col gap-[2.4cqw] bg-stage p-[5cqw] text-stage-ink",
        // Chừa chỗ cho dải "câu hỏi được chiếu" để không che giải thích.
        reserveBottom && "pb-[11cqw]",
      )}
    >
      <h2 className="m-0 text-[length:calc(var(--proj-title)*0.75)] font-bold leading-[1.2] text-balance">
        {quiz.question}
      </h2>

      {quiz.status === "REVEALED" ? (
        <div className="flex flex-1 flex-col gap-[2cqw]">
          <QuizResultChart
            size="projector"
            options={quiz.options}
            distribution={quiz.distribution}
            total={quiz.totalAnswers}
            correctOptionId={quiz.correctOptionId}
          />
          <p className="m-0 mt-auto flex items-start gap-[1cqw] text-[length:calc(var(--proj-body)*0.85)]">
            <CircleCheck aria-hidden className="mt-[0.15em] size-[1.1em] shrink-0 text-success" />
            <span>
              <span className="font-semibold">
                Đáp án {optionLetter(quiz.options.findIndex((o) => o.id === quiz.correctOptionId))}.
              </span>{" "}
              {quiz.explanation}
            </span>
          </p>
        </div>
      ) : (
        <>
          <ul className="m-0 grid flex-1 list-none grid-cols-2 content-start gap-[1.6cqw] p-0">
            {quiz.options.map((option, i) => (
              <li
                key={option.id}
                className="flex items-center gap-[1.2cqw] rounded-card border-2 border-border px-[1.6cqw] py-[1.2cqw] text-[length:var(--proj-body)] leading-tight"
              >
                <span className="font-bold">{optionLetter(i)}</span>
                <span>{option.text}</span>
              </li>
            ))}
          </ul>
          <p className="m-0 inline-flex items-center gap-[0.5em] text-[length:var(--proj-body)] text-ink-muted">
            {quiz.status === "OPEN" ? (
              <>
                <Smartphone aria-hidden className="size-[1em]" /> Trả lời trên điện thoại
              </>
            ) : (
              <>
                <Lock aria-hidden className="size-[1em]" /> Đã đóng — chờ công bố kết quả
              </>
            )}
          </p>
        </>
      )}
    </div>
  );
}
