import { ListChecks, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { Button, EmptyState, Skeleton } from "@/design-system";
import { useDeck } from "@/features/deck/queries";
import { DeckHeader } from "@/features/editor/DeckHeader";
import { LiveLockBanner } from "@/features/editor/LiveLockBanner";
import { QuizCard } from "@/features/quiz/QuizCard";
import { useCreateManualQuiz, useQuizzes } from "@/features/quiz/queries";
import { SourceSlidePanel } from "@/features/quiz/SourceSlidePanel";
import { errorText } from "@/lib/errors";
import { usePresentDeck } from "@/features/session/usePresentDeck";
import { cn } from "@/lib/utils";

type Filter = "ALL" | "DRAFT" | "APPROVED";

/** H8 · Ngân hàng quiz và duyệt. */
export default function QuizBankPage() {
  const { id = "" } = useParams();
  const deckQ = useDeck(id);
  const quizzes = useQuizzes(id);
  const createManual = useCreateManualQuiz(id);
  const presenter = usePresentDeck();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [newSlideId, setNewSlideId] = useState("");

  if (deckQ.isPending) return <Skeleton className="h-96" />;
  if (deckQ.isError) {
    return (
      <EmptyState title="Không mở được bài giảng" description={errorText(deckQ.error)}>
        <Button variant="primary" asChild>
          <Link to="/" className="no-underline">
            Về Dashboard
          </Link>
        </Button>
      </EmptyState>
    );
  }
  const { deck, liveSessionId } = deckQ.data;
  const all = quizzes.data ?? [];
  const counts = { ALL: all.length, DRAFT: all.filter((q) => q.status === "DRAFT").length, APPROVED: all.filter((q) => q.status === "APPROVED").length };
  const shown = filter === "ALL" ? all : all.filter((q) => q.status === filter);
  const focusIndex = deck.slides.findIndex((s) => s.id === focusedId);
  const sourceFor = newSlideId || focusedId || deck.slides[0]?.id || "";
  const FILTERS: ReadonlyArray<[Filter, string]> = [["ALL", "Tất cả"], ["DRAFT", "Nháp AI"], ["APPROVED", "Đã duyệt"]];

  return (
    <div className="flex flex-col gap-4">
      <DeckHeader
        deckId={deck.id}
        title={deck.title}
        source={deck.source}
        active="quizzes"
        liveSessionId={liveSessionId}
        onPresent={() => presenter.present(deck.id)}
      />
      {liveSessionId && <LiveLockBanner sessionId={liveSessionId} />}
      {presenter.errorMessage && (
        <p role="alert" className="m-0 rounded-card bg-danger-soft px-4 py-2 text-sm text-danger">
          {presenter.errorMessage}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Lọc quiz" className="flex gap-1">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={cn(
                "min-h-9 rounded-pill border px-3 text-sm font-medium",
                filter === key ? "border-ink bg-ink text-white" : "border-border bg-surface text-ink-muted hover:bg-neutral-soft",
              )}
            >
              {label} ({counts[key]})
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <select
            aria-label="Slide căn cứ cho quiz thủ công"
            className="h-10 rounded-input border border-border bg-surface px-3 text-sm"
            value={sourceFor}
            onChange={(e) => setNewSlideId(e.target.value)}
          >
            {deck.slides.map((s, i) => (
              <option key={s.id} value={s.id}>
                Slide {i + 1}
              </option>
            ))}
          </select>
          <Button
            loading={createManual.isPending}
            onClick={() => createManual.mutate(sourceFor, { onSuccess: (q) => setFocusedId(q.sourceSlideId) })}
          >
            <Plus aria-hidden /> Tạo quiz thủ công
          </Button>
        </div>
      </div>
      {createManual.isError && (
        <p role="alert" className="m-0 text-sm text-danger">
          {errorText(createManual.error)}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-4">
          {quizzes.isPending && (
            <div aria-busy className="flex flex-col gap-3">
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
            </div>
          )}
          {quizzes.isError && (
            <EmptyState icon={ListChecks} title="Không tải được quiz" description={errorText(quizzes.error)}>
              <Button variant="primary" onClick={() => quizzes.refetch()}>
                Thử lại
              </Button>
            </EmptyState>
          )}
          {quizzes.isSuccess && shown.length === 0 && (
            <EmptyState
              icon={ListChecks}
              title="Chưa có quiz"
              description="Chọn slide ở Trình soạn thảo để AI tạo quiz, hoặc tạo thủ công."
            />
          )}
          {shown.map((q) => (
            <QuizCard key={q.id} quiz={q} slides={deck.slides} focusedSlideId={focusedId} onFocusSlide={setFocusedId} />
          ))}
        </div>
        <SourceSlidePanel slide={focusIndex >= 0 ? (deck.slides[focusIndex] ?? null) : null} index={focusIndex} />
      </div>
    </div>
  );
}
