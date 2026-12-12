import { ClipboardPaste, FilePlus2, FileUp, Lightbulb, Presentation } from "lucide-react";
import type { DeckSummary } from "@slides/shared";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button, ConfirmDialog, EmptyState, Skeleton, Spinner } from "@/design-system";
import { DeckRow } from "@/features/deck/DeckRow";
import { useCreateBlankDeck, useDecks, useDeleteDeck } from "@/features/deck/queries";
import { errorText } from "@/lib/errors";
import { usePresentDeck } from "@/features/session/usePresentDeck";

const CARD_CLASS =
  "flex min-h-24 flex-col justify-between rounded-card border border-border bg-surface p-4 text-left font-semibold text-ink no-underline shadow-card transition-colors duration-[var(--dur-fade)] hover:border-primary disabled:opacity-60";

const START_LINKS = [
  { to: "/new/idea", label: "Từ ý tưởng", Icon: Lightbulb },
  { to: "/new/paste", label: "Dán nội dung", Icon: ClipboardPaste },
  { to: "/new/pptx", label: "Nhập .pptx", Icon: FileUp },
] as const;

/** H2 · Dashboard — trang chủ mặc định (bỏ qua H1 Đăng nhập). */
export default function DashboardPage() {
  const navigate = useNavigate();
  const decks = useDecks();
  const createBlank = useCreateBlankDeck();
  const remove = useDeleteDeck();
  const [toDelete, setToDelete] = useState<DeckSummary | null>(null);

  const presenter = usePresentDeck();

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="m-0 text-2xl font-bold">Bài giảng của bạn</h1>
        <p className="m-0 text-ink-muted">Chọn một cách để bắt đầu soạn bài.</p>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <button
            type="button"
            className={CARD_CLASS}
            disabled={createBlank.isPending}
            onClick={() => createBlank.mutate(undefined, { onSuccess: ({ id }) => navigate(`/p/${id}/edit`) })}
          >
            {createBlank.isPending ? <Spinner className="size-5 text-primary" label="Đang tạo" /> : <FilePlus2 className="size-5 text-primary" aria-hidden />}
            Trống
          </button>
          {START_LINKS.map(({ to, label, Icon }) => (
            <Link key={to} to={to} className={CARD_CLASS}>
              <Icon className="size-5 text-primary" aria-hidden />
              {label}
            </Link>
          ))}
        </div>
        {createBlank.isError && (
          <p role="alert" className="m-0 text-sm text-danger">
            {errorText(createBlank.error)}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="m-0 text-lg font-semibold">Danh sách bài giảng</h2>
        {decks.isPending && (
          <div aria-busy className="flex flex-col gap-3">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        )}
        {decks.isError && (
          <EmptyState icon={Presentation} title="Không tải được danh sách" description={errorText(decks.error)}>
            <Button variant="primary" onClick={() => decks.refetch()}>
              Thử lại
            </Button>
          </EmptyState>
        )}
        {decks.data?.length === 0 && (
          <EmptyState icon={Presentation} title="Chưa có bài giảng" description="Chọn một cách bắt đầu ở phía trên." />
        )}
        {decks.data?.map((deck) => (
          <DeckRow
            key={deck.id}
            deck={deck}
            onPresent={(deckId) => presenter.present(deckId)}
            onDelete={(d) => {
              remove.reset();
              setToDelete(d);
            }}
          />
        ))}
        {presenter.errorMessage && (
          <p role="alert" className="m-0 text-sm text-danger">
            Không mở được phiên: {presenter.errorMessage}
          </p>
        )}
        {remove.isError && (
          <p role="alert" className="m-0 text-sm text-danger">
            Không xóa được bài giảng: {errorText(remove.error)}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Xóa bài giảng này?"
        description={
          <>
            <strong>{toDelete?.title}</strong> — Toàn bộ slide và quiz đi kèm sẽ bị xóa vĩnh viễn.
          </>
        }
        confirmLabel="Xóa bài giảng"
        loading={remove.isPending}
        onCancel={() => !remove.isPending && setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id, { onSettled: () => setToDelete(null) })}
      />
    </section>
  );
}
