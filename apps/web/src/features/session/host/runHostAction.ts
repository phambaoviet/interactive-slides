import type { ApiResult } from "@slides/shared";
import type { HostView } from "@slides/shared/views/host";
import { messageFor } from "@/lib/errors";
import type { HostActions } from "@/lib/socketClient";
import { useHostStore } from "../stores/hostStore";

/** Gọi một lệnh của Giảng viên; lỗi được đổi sang tiếng Việt và hiện ở thông báo góc. */
export async function runHostAction(fn: (actions: HostActions) => Promise<ApiResult<null>>): Promise<boolean> {
  const { actions, setNotice } = useHostStore.getState();
  if (!actions) return false;
  const result = await fn(actions);
  setNotice(result.ok ? null : (result.message ?? messageFor(result.code)));
  return result.ok;
}

/** Dòng "Máy chiếu đang hiện: …" — luôn cho giảng viên biết lớp đang thấy gì. */
export function describeProjector(view: HostView): string {
  if (view.session.status === "ENDED") return "Màn hình kết thúc phiên";
  const parts: string[] = [];
  const run = view.activeQuizRun?.run;
  if (!run) parts.push(`Slide ${view.currentSlide.order + 1}`);
  else if (run.status === "OPEN") parts.push("Quiz đang mở (không hiện số liệu)");
  else if (run.status === "CLOSED") parts.push("Quiz đã đóng, chờ công bố");
  else parts.push("Kết quả quiz");
  if (view.session.qrVisible) parts.push("lớp QR");
  if (view.questions.some((q) => q.status === "SHOWN")) parts.push("câu hỏi được chiếu");
  return parts.join(" + ");
}
