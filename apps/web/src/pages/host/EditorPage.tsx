import type { Deck, Slide } from "@slides/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button, ConfirmDialog, EmptyState, Skeleton, Spinner } from "@/design-system";
import { decksKey, deckKey, useDeck } from "@/features/deck/queries";
import { DeckHeader } from "@/features/editor/DeckHeader";
import { LiveLockBanner } from "@/features/editor/LiveLockBanner";
import { NotesPanel } from "@/features/editor/NotesPanel";
import { SlideForm } from "@/features/editor/SlideForm";
import { SlideList } from "@/features/editor/SlideList";
import { useDeckEditor } from "@/features/editor/useDeckEditor";
import { useGenerateQuizzes, useQuizzes } from "@/features/quiz/queries";
import { SlideRenderer } from "@/features/slides/SlideRenderer";
import { errorText } from "@/lib/errors";
import { saveDeck } from "@/lib/apiClient";
import { usePresentDeck } from "@/features/session/usePresentDeck";

/** H7 · Trình soạn thảo. */
export default function EditorPage() {
  const { id } = useParams();
  const deck = useDeck(id);
  if (deck.isPending) {
    return (
      <div aria-busy className="flex flex-col gap-4">
        <Skeleton className="h-12" />
        <Skeleton className="h-96" />
      </div>
    );
  }
  if (deck.isError) {
    return (
      <EmptyState title="Không mở được bài giảng" description={errorText(deck.error)}>
        <Button variant="primary" asChild>
          <Link to="/" className="no-underline">
            Về Dashboard
          </Link>
        </Button>
      </EmptyState>
    );
  }
  return <EditorBody key={deck.data.deck.id} deck={deck.data.deck} liveSessionId={deck.data.liveSessionId} />;
}

function EditorBody({ deck: initial, liveSessionId }: { deck: Deck; liveSessionId: string | null }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { state, selected, dispatch } = useDeckEditor(initial);
  const { deck, dirty } = state;
  const locked = liveSessionId !== null;
  const quizzes = useQuizzes(deck.id);
  const generate = useGenerateQuizzes(deck.id);
  const [toRemove, setToRemove] = useState<Slide | null>(null);

  const save = useMutation({
    mutationFn: () => saveDeck(deck),
    onSuccess: (saved) => {
      dispatch({ type: "saved", deck: saved });
      void qc.invalidateQueries({ queryKey: decksKey });
      void qc.invalidateQueries({ queryKey: deckKey(deck.id) });
    },
  });

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  const createQuizzes = useMutation({
    mutationFn: async () => {
      if (dirty && !locked) await save.mutateAsync();
      await generate.mutateAsync(state.checked);
    },
    onSuccess: () => navigate(`/p/${deck.id}/quizzes`),
  });

  const approved = (quizzes.data ?? []).filter((q) => q.status === "APPROVED");
  const removeQuizCount = toRemove ? (quizzes.data ?? []).filter((q) => q.sourceSlideId === toRemove.id).length : 0;
  const presenter = usePresentDeck();
  const present = () => presenter.present(deck.id);

  const status = locked ? null : (
    <div className="flex items-center gap-2">
      <span role="status" className="text-sm text-ink-muted">
        {save.isPending ? "Đang lưu…" : dirty ? "Chưa lưu" : "Đã lưu"}
      </span>
      <Button variant="primary" loading={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
        Lưu
      </Button>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <DeckHeader
        deckId={deck.id}
        title={deck.title}
        source={deck.source}
        active="edit"
        onTitleChange={(title) => dispatch({ type: "rename", title })}
        titleDisabled={locked}
        status={status}
        liveSessionId={liveSessionId}
        onPresent={present}
      />
      {liveSessionId && <LiveLockBanner sessionId={liveSessionId} />}
      {(save.isError || createQuizzes.isError || presenter.errorMessage) && (
        <p role="alert" className="m-0 rounded-card bg-danger-soft px-4 py-2 text-sm text-danger">
          {presenter.errorMessage ?? errorText(save.error ?? createQuizzes.error)}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)_320px]">
        <aside aria-label="Slide" className="flex flex-col gap-3">
          <SlideList
            slides={deck.slides}
            selectedId={state.selectedId}
            checked={state.checked}
            locked={locked}
            onSelect={(sid) => dispatch({ type: "select", id: sid })}
            onToggle={(sid) => dispatch({ type: "toggle", id: sid })}
            onAdd={() => dispatch({ type: "add" })}
            onRemove={setToRemove}
            onMove={(from, to) => dispatch({ type: "move", from, to })}
          />
          <Button
            variant="primary"
            disabled={state.checked.length === 0 || createQuizzes.isPending}
            loading={createQuizzes.isPending}
            onClick={() => createQuizzes.mutate()}
          >
            {createQuizzes.isPending ? "AI đang tạo quiz…" : `Tạo quiz từ ${state.checked.length} slide đã chọn`}
          </Button>
        </aside>

        <section aria-label="Biên tập slide" className="flex min-w-0 flex-col gap-4">
          {selected ? (
            <>
              <SlideForm
                key={selected.id}
                content={selected.content}
                disabled={locked}
                approvedQuizzes={approved}
                onChange={(content) => dispatch({ type: "content", id: selected.id, content })}
              />
              <div className="flex flex-col gap-1.5">
                <h2 className="m-0 text-xs font-semibold uppercase tracking-wide text-ink-muted">Xem trước</h2>
                <SlideRenderer size="editor" content={selected.content} slideId={selected.id} />
              </div>
            </>
          ) : (
            <EmptyState title="Chọn một slide để sửa" />
          )}
        </section>

        <aside aria-label="Ghi chú và AI">
          {selected && (
            <NotesPanel
              key={selected.id}
              content={selected.content}
              notes={selected.notes}
              disabled={locked}
              onChange={(notes) => dispatch({ type: "notes", id: selected.id, notes })}
            />
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={toRemove !== null}
        title="Xóa slide?"
        description={
          removeQuizCount > 0
            ? `Slide này là căn cứ của ${removeQuizCount} quiz — các quiz đó sẽ bị xóa khi bạn lưu.`
            : "Slide sẽ bị xóa khi bạn lưu."
        }
        confirmLabel="Xóa slide"
        onCancel={() => setToRemove(null)}
        onConfirm={() => {
          if (toRemove) dispatch({ type: "remove", id: toRemove.id });
          setToRemove(null);
        }}
      />
      {createQuizzes.isPending && <Spinner className="sr-only" label="AI đang tạo quiz" />}
    </div>
  );
}
