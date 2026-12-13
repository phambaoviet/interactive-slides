import { MonitorX, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { useParams, useSearchParams } from "react-router";
import { ShownQuestionBanner } from "@/features/qa/ShownQuestionBanner";
import { QuizProjectorScreen } from "@/features/quiz/QuizProjectorScreen";
import { useProjectorSession } from "@/features/session/projector/useProjectorSession";
import { QrPanel } from "@/features/session/QrPanel";
import { useProjectorStore } from "@/features/session/stores/projectorStore";
import { SlideRenderer } from "@/features/slides/SlideRenderer";

/**
 * P1 · Máy chiếu (không thanh công cụ, không con trỏ). Trạng thái:
 * Slide · Lớp QR (phủ lên) · Quiz đang mở/đã đóng (không số liệu) · Kết quả (REVEALED)
 * · Câu hỏi được chiếu (dải dưới) · Phiên đã kết thúc.
 */
export default function ProjectorPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  useProjectorSession(id, params.get("t"));
  const view = useProjectorStore((s) => s.view);
  const error = useProjectorStore((s) => s.error);
  const connection = useProjectorStore((s) => s.connection);

  if (error && !view) {
    return (
      <StageMessage
        icon={<MonitorX aria-hidden className="size-[6cqw] text-ink-muted" />}
        title="Liên kết máy chiếu không hợp lệ"
        body="Hãy bấm “Mở máy chiếu” từ Bàn điều khiển."
      />
    );
  }
  if (!view) {
    return <StageMessage title="Đang chờ kết nối…" body="Mở Bàn điều khiển của giảng viên trên máy này." />;
  }
  if (view.status === "ENDED") {
    return <StageMessage title="Phiên đã kết thúc" body="Cảm ơn các bạn đã tham gia!" />;
  }

  const quiz = view.activeQuiz;
  const baseKey = quiz ? `${quiz.runId}:${quiz.status}` : view.currentSlide.id;

  return (
    <div className="@container absolute inset-0 overflow-hidden">
      <div key={baseKey} className="absolute inset-0 animate-fade-in">
        {quiz ? (
          <QuizProjectorScreen quiz={quiz} reserveBottom={view.shownQuestion !== null} />
        ) : (
          <SlideRenderer size="projector" content={view.currentSlide.content} className="absolute inset-0" />
        )}
      </div>

      {view.join && (
        <div className="absolute inset-0 flex animate-fade-in items-center justify-center bg-stage text-stage-ink">
          <QrPanel code={view.join.code} url={view.join.url} variant="projector" />
        </div>
      )}

      {view.shownQuestion && (
        <ShownQuestionBanner
          key={view.shownQuestion.id}
          size="projector"
          text={view.shownQuestion.text}
          className="absolute inset-x-0 bottom-0"
        />
      )}

      {connection === "offline" && (
        <p className="absolute right-[1.5cqw] top-[1.5cqw] m-0 inline-flex items-center gap-2 rounded-pill bg-danger-soft px-3 py-1 text-sm font-medium text-danger">
          <WifiOff aria-hidden className="size-4" /> Mất kết nối với bàn điều khiển
        </p>
      )}
    </div>
  );
}

function StageMessage({ title, body, icon }: { title: string; body: string; icon?: ReactNode }) {
  return (
    <div className="@container absolute inset-0 flex animate-fade-in flex-col items-center justify-center gap-[2cqw] bg-stage p-[6cqw] text-center text-stage-ink">
      {icon}
      <h1 className="m-0 text-[length:var(--proj-title)] font-bold leading-[1.2]">{title}</h1>
      <p className="m-0 text-[length:var(--proj-body)] text-ink-muted">{body}</p>
    </div>
  );
}
