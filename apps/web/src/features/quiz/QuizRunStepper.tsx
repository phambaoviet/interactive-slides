import type { QuizRunStatus } from "@slides/shared";
import { Stepper } from "@/design-system";

const STEPS = [
  { id: "OPEN", label: "Mở" },
  { id: "CLOSED", label: "Đóng" },
  { id: "REVEALED", label: "Công bố" },
] as const;

const INDEX: Record<QuizRunStatus, number> = { OPEN: 0, CLOSED: 1, REVEALED: 2 };

/** ① Mở ── ② Đóng ── ③ Công bố */
export function QuizRunStepper({ status }: { status: QuizRunStatus }) {
  return <Stepper steps={STEPS} current={INDEX[status]} aria-label="Tiến trình quiz" />;
}
