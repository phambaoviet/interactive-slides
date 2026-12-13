import type { HostView } from "@slides/shared/views/host";
import { CircleCheck, MonitorUp, QrCode, Users, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import {
  Badge,
  Button,
  ConfirmDialog,
  ConnectionBanner,
  Dialog,
  Spinner,
  StatusPill,
  TabPanel,
  Tabs,
  VisibilityTag,
  type TabItem,
} from "@/design-system";
import { QaPanel } from "@/features/qa/QaPanel";
import { QuizHostPanel } from "@/features/quiz/QuizHostPanel";
import { ReactionSummary } from "@/features/reaction/ReactionSummary";
import { describeProjector, runHostAction } from "@/features/session/host/runHostAction";
import { useHostSession } from "@/features/session/host/useHostSession";
import { QrPanel } from "@/features/session/QrPanel";
import { SlideNav } from "@/features/session/SlideNav";
import { SlideOutline } from "@/features/session/SlideOutline";
import { useHostStore, type HostTab } from "@/features/session/stores/hostStore";
import { SlideRenderer } from "@/features/slides/SlideRenderer";
import { messageFor } from "@/lib/errors";

/** H9 · Bàn điều khiển giảng viên. */
export default function PresenterPage() {
  const { id } = useParams();
  useHostSession(id);
  const view = useHostStore((s) => s.view);
  const error = useHostStore((s) => s.error);

  useHostShortcuts(view !== null && view.session.status === "LIVE");

  if (error && !view) {
    return (
      <CenteredMessage title="Không mở được phiên" body={error.message ?? messageFor(error.code)}>
        <Button variant="primary" asChild>
          <Link to="/" className="no-underline">
            Về Dashboard
          </Link>
        </Button>
      </CenteredMessage>
    );
  }
  if (!view) {
    return (
      <CenteredMessage title="Đang mở phiên…">
        <Spinner className="size-6 text-primary" label="Đang tải" />
      </CenteredMessage>
    );
  }
  if (view.session.status === "ENDED") return <EndedScreen view={view} />;
  return <Console view={view} />;
}

/** ←/→ đổi slide, Q bật/tắt QR máy chiếu. Bỏ qua khi đang gõ hoặc có hộp thoại mở. */
function useHostShortcuts(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], [role='tablist']")) return;
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        runHostAction((a) => a.next());
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        runHostAction((a) => a.prev());
      } else if (e.key === "q" || e.key === "Q") {
        const visible = useHostStore.getState().view?.session.qrVisible ?? false;
        runHostAction((a) => a.setQrVisible(!visible));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}

function Console({ view }: { view: HostView }) {
  const activeTab = useHostStore((s) => s.activeTab);
  const setActiveTab = useHostStore((s) => s.setActiveTab);
  const connection = useHostStore((s) => s.connection);
  const { session, currentSlide, nextSlide, slides } = view;
  const pendingCount = view.questions.filter((q) => q.status === "PENDING").length;

  const tabs: TabItem<HostTab>[] = [
    { id: "quiz", label: "Quiz", adornment: view.activeQuizRun && <StatusPill status={view.activeQuizRun.run.status} /> },
    {
      id: "qa",
      label: "Câu hỏi",
      adornment: pendingCount > 0 && <Badge tone="pending" label={`${pendingCount} câu đang chờ`}>{pendingCount}</Badge>,
    },
    { id: "reactions", label: "Biểu cảm" },
  ];

  return (
    <>
      <ConsoleHeader view={view} />
      <ConnectionBanner status={connection} />
      <div className="grid min-h-0 flex-1 grid-cols-[220px_minmax(0,1fr)_400px]">
        {/* Cột 1 · Dàn ý */}
        <aside className="min-h-0 overflow-y-auto border-r border-border bg-surface p-3">
          <h2 className="m-0 mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Dàn ý</h2>
          <SlideOutline
            slides={slides}
            currentSlideId={session.currentSlideId}
            publishedSlideIds={session.publishedSlideIds}
            onSelect={(slideId) => runHostAction((a) => a.goTo(slideId))}
          />
        </aside>

        {/* Cột 2 · Lớp đang thấy + Chỉ bạn thấy */}
        <main className="flex min-h-0 flex-col gap-4 overflow-y-auto p-5">
          <section aria-label="Lớp đang thấy" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <VisibilityTag kind="live" detail={`Slide ${currentSlide.order + 1}/${slides.length}`} />
              <span className="truncate text-xs text-ink-muted">
                Máy chiếu đang hiện: <span className="font-semibold text-ink">{describeProjector(view)}</span>
              </span>
            </div>
            <div className="mx-auto w-full max-w-[880px] rounded-card ring-2 ring-live/70 ring-offset-2 ring-offset-bg">
              <SlideRenderer size="host" content={currentSlide.content} slideId={currentSlide.id} />
            </div>
            <div className="mx-auto w-full max-w-[880px]">
              <SlideNav
                index={currentSlide.order}
                total={slides.length}
                onPrev={() => runHostAction((a) => a.prev())}
                onNext={() => runHostAction((a) => a.next())}
              />
            </div>
          </section>

          <section
            aria-label="Chỉ bạn thấy"
            className="mx-auto flex w-full max-w-[880px] flex-col gap-3 rounded-card border border-private/30 bg-private-soft/50 p-4"
          >
            <VisibilityTag kind="private" detail="slide kế tiếp và ghi chú" />
            <div className="grid grid-cols-[minmax(0,240px)_minmax(0,1fr)] gap-4">
              <div className="flex flex-col gap-1.5">
                <h3 className="m-0 text-xs font-semibold text-ink-muted">
                  {nextSlide ? `Slide kế: ${nextSlide.order + 1}` : "Slide kế"}
                </h3>
                {nextSlide ? (
                  <SlideRenderer size="thumb" content={nextSlide.content} slideId={nextSlide.id} />
                ) : (
                  <p className="m-0 flex aspect-video items-center justify-center rounded-card border border-dashed border-border text-sm text-ink-muted">
                    Đây là slide cuối
                  </p>
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <h3 className="m-0 text-xs font-semibold text-ink-muted">Ghi chú</h3>
                <p className="m-0 min-h-24 whitespace-pre-wrap rounded-card bg-surface p-3 text-base leading-relaxed">
                  {currentSlide.notes || <span className="text-ink-muted">Slide này chưa có ghi chú.</span>}
                </p>
              </div>
            </div>
          </section>
        </main>

        {/* Cột 3 · Quiz / Câu hỏi / Biểu cảm */}
        <aside className="flex min-h-0 flex-col border-l border-border bg-surface">
          <Tabs
            items={tabs}
            value={activeTab}
            onChange={setActiveTab}
            idPrefix="host"
            aria-label="Công cụ tương tác"
            className="px-3 pt-2"
          />
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <TabPanel idPrefix="host" id="quiz" active={activeTab === "quiz"}>
              <QuizHostPanel view={view} />
            </TabPanel>
            <TabPanel idPrefix="host" id="qa" active={activeTab === "qa"}>
              <QaPanel questions={view.questions} />
            </TabPanel>
            <TabPanel idPrefix="host" id="reactions" active={activeTab === "reactions"}>
              <ReactionSummary
                slides={slides}
                currentSlideId={session.currentSlideId}
                publishedSlideIds={session.publishedSlideIds}
                reactionsBySlide={view.reactionsBySlide}
              />
            </TabPanel>
          </div>
        </aside>
      </div>
      <NoticeToast />
    </>
  );
}

function ConsoleHeader({ view }: { view: HostView }) {
  const [qrOpen, setQrOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const { session } = view;
  const joinUrl = `${window.location.origin}/j/${session.joinCode}`;

  const openProjector = () => {
    const url = `/s/${session.id}/projector?t=${encodeURIComponent(view.projectorToken)}`;
    window.open(url, `projector-${session.id}`, "popup,width=1280,height=720");
  };

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-surface px-4 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <Link to="/" className="truncate font-semibold text-ink no-underline hover:underline" title={view.deckTitle}>
          {view.deckTitle}
        </Link>
        <StatusPill status="LIVE" />
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span className="text-ink-muted">Mã:</span>
        <span className="font-mono text-base font-bold tracking-[0.15em]">{session.joinCode}</span>
        <Button size="sm" variant="ghost" onClick={() => setQrOpen(true)} aria-label="Xem mã QR vào lớp">
          <QrCode aria-hidden /> QR
        </Button>
      </div>
      <span className="inline-flex items-center gap-1.5 text-sm">
        <Users aria-hidden className="size-4 text-ink-muted" />
        <span className="font-mono font-semibold tabular-nums">{view.onlineCount}</span> online
      </span>
      <span className="inline-flex items-center gap-1.5 text-sm text-success">
        <CircleCheck aria-hidden className="size-4" /> Đã kết nối
      </span>

      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="toggle"
          pressed={session.qrVisible}
          onClick={() => runHostAction((a) => a.setQrVisible(!session.qrVisible))}
          aria-keyshortcuts="Q"
          title="Phím tắt: Q"
        >
          <QrCode aria-hidden /> QR máy chiếu: {session.qrVisible ? "Đang hiện" : "Đang ẩn"}
        </Button>
        <Button variant="primary" onClick={openProjector}>
          <MonitorUp aria-hidden /> Mở máy chiếu
        </Button>
        <Button variant="danger" onClick={() => setConfirmEnd(true)}>
          Kết thúc
        </Button>
      </div>

      <Dialog
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title="Mã vào lớp"
        description="Chỉ hiện trên laptop của bạn. Bật “QR máy chiếu” (phím Q) để cả lớp thấy."
      >
        <QrPanel code={session.joinCode} url={joinUrl} variant="compact" />
      </Dialog>
      <ConfirmDialog
        open={confirmEnd}
        title="Kết thúc phiên?"
        description="Máy chiếu và điện thoại sinh viên sẽ chuyển sang màn “Phiên đã kết thúc”. Không mở lại được."
        confirmLabel="Kết thúc phiên"
        onCancel={() => setConfirmEnd(false)}
        onConfirm={() => {
          runHostAction((a) => a.endSession());
          setConfirmEnd(false);
        }}
      />
    </header>
  );
}

function NoticeToast() {
  const notice = useHostStore((s) => s.notice);
  const setNotice = useHostStore((s) => s.setNotice);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice, setNotice]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-20">
      {notice && (
        <div className="pointer-events-auto flex animate-fade-in items-center gap-3 rounded-card bg-ink px-4 py-3 text-sm text-white shadow-overlay">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Đóng thông báo"
            className="inline-flex size-8 items-center justify-center rounded-input hover:bg-white/10"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function EndedScreen({ view }: { view: HostView }) {
  const shownSlides = view.session.publishedSlideIds.length;
  return (
    <CenteredMessage
      title="Phiên đã kết thúc"
      body={`${view.deckTitle} · đã chiếu ${shownSlides}/${view.slides.length} slide · ${view.questions.length} câu hỏi từ sinh viên.`}
    >
      <Button variant="primary" asChild>
        <Link to="/" className="no-underline">
          Về Dashboard
        </Link>
      </Button>
    </CenteredMessage>
  );
}

function CenteredMessage({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="m-0 text-xl font-semibold">{title}</h1>
      {body && <p className="m-0 max-w-prose text-ink-muted">{body}</p>}
      {children}
    </div>
  );
}
