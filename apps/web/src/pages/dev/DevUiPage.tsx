import type { ConnectionStatus, SlideContent } from "@slides/shared";
import { Monitor, QrCode } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  Button,
  ConnectionBanner,
  STATUS_DEFS,
  StatusPill,
  Stepper,
  VisibilityTag,
  type KnownStatus,
} from "@/design-system";
import { SlideRenderer } from "@/features/slides/SlideRenderer";

/** Trang xem nhanh design system — chỉ tồn tại khi chạy `vite dev`. */

const SAMPLE_SLIDES: { id: string; content: SlideContent }[] = [
  {
    id: "s1",
    content: {
      type: "TITLE",
      title: "TicketBox: Hai người cùng đặt một ghế",
      subtitle: "Vì sao nhìn thấy ghế trống chưa có nghĩa là đã giữ được ghế",
    },
  },
  {
    id: "s4",
    content: {
      type: "CONTENT",
      title: "Thấy ghế trống ≠ giữ được ghế",
      bullets: [
        "Trang chọn ghế chỉ là ảnh chụp tại một thời điểm",
        "Giữ ghế là một yêu cầu gửi lên server",
        "Server xác nhận yêu cầu đến trước",
        "Yêu cầu đến sau nhận lỗi “Ghế đã có người giữ”",
        "Ràng buộc duy nhất trong CSDL chặn ghi trùng",
        "Giao diện phải cập nhật lại trạng thái ghế",
      ],
    },
  },
  {
    id: "s5",
    content: {
      type: "QUIZ",
      prompt: "An và Bình cùng thấy ghế A5 trống. Cả hai đã giữ được ghế chưa?",
      quizId: null,
    },
  },
];

const QUIZ_STEPS = [
  { id: "OPEN", label: "Mở" },
  { id: "CLOSED", label: "Đóng" },
  { id: "REVEALED", label: "Công bố" },
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-card border border-border bg-surface p-6 shadow-card">
      <h2 className="m-0 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function DevUiPage() {
  const [qr, setQr] = useState(false);
  const [step, setStep] = useState(0);
  const [connection, setConnection] = useState<ConnectionStatus>("reconnecting");
  const [slideIndex, setSlideIndex] = useState(1);
  const current = SAMPLE_SLIDES[slideIndex] ?? SAMPLE_SLIDES[0]!;

  return (
    <div className="min-h-dvh bg-bg">
      <ConnectionBanner status={connection} />
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8">
        <h1 className="m-0 text-2xl font-bold">Design system</h1>

        <Section title="Button">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Bắt đầu trình chiếu</Button>
            <Button variant="secondary">Soạn</Button>
            <Button variant="ghost">Hủy</Button>
            <Button variant="danger">Kết thúc phiên</Button>
            <Button variant="toggle" pressed={qr} onClick={() => setQr((v) => !v)}>
              <QrCode aria-hidden />
              QR máy chiếu: {qr ? "Đang hiện" : "Đang ẩn"}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" size="sm">
              sm 32px
            </Button>
            <Button variant="primary" size="md">
              md 40px
            </Button>
            <Button variant="primary" size="lg">
              lg 48px
            </Button>
            <Button variant="primary" loading>
              Tạo bản nháp
            </Button>
            <Button variant="secondary" disabled>
              Không khả dụng
            </Button>
            <Button variant="secondary" size="sm">
              <Monitor aria-hidden />
              Mở máy chiếu
            </Button>
          </div>
        </Section>

        <Section title="VisibilityTag · StatusPill">
          <div className="flex flex-wrap gap-6">
            <VisibilityTag kind="live" detail="Slide 4/6" />
            <VisibilityTag kind="private" />
          </div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(STATUS_DEFS) as KnownStatus[]).map((s) => (
              <StatusPill key={s} status={s} />
            ))}
            <StatusPill status="DRAFT" label="Từ PPTX" />
          </div>
        </Section>

        <Section title="Stepper · ConnectionBanner">
          <Stepper steps={QUIZ_STEPS} current={step} aria-label="Vòng quiz" className="max-w-md" />
          <div className="flex flex-wrap gap-2">
            {QUIZ_STEPS.map((s, i) => (
              <Button key={s.id} size="sm" variant="ghost" onClick={() => setStep(i)}>
                Bước {i + 1}
              </Button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => setStep(3)}>
              Xong hết
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["online", "reconnecting", "offline"] as const).map((c) => (
              <Button
                key={c}
                size="sm"
                variant="toggle"
                pressed={connection === c}
                onClick={() => setConnection(c)}
              >
                {c}
              </Button>
            ))}
          </div>
        </Section>

        <Section title="SlideRenderer">
          <div className="flex gap-2">
            {SAMPLE_SLIDES.map((s, i) => (
              <Button
                key={s.id}
                size="sm"
                variant="toggle"
                pressed={slideIndex === i}
                onClick={() => setSlideIndex(i)}
              >
                {s.content.type}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-[160px_1fr] items-start gap-6">
            <div className="flex flex-col gap-2">
              <p className="m-0 text-xs text-ink-muted">thumb</p>
              {SAMPLE_SLIDES.map((s) => (
                <SlideRenderer key={s.id} size="thumb" content={s.content} />
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <VisibilityTag kind="live" detail={`host · ${current.content.type}`} />
              <SlideRenderer size="host" slideId={current.id} content={current.content} />
            </div>
          </div>

          <div className="grid grid-cols-[360px_1fr] items-start gap-6">
            <div className="flex flex-col gap-2">
              <p className="m-0 text-xs text-ink-muted">mobile (360px)</p>
              <SlideRenderer size="mobile" slideId={current.id} content={current.content} />
            </div>
            <div className="flex flex-col gap-2">
              <p className="m-0 text-xs text-ink-muted">
                projector (thang chữ theo vw — xem toàn màn ở /s/demo/projector)
              </p>
              <SlideRenderer size="projector" slideId={current.id} content={current.content} />
            </div>
          </div>
        </Section>
      </main>
    </div>
  );
}
