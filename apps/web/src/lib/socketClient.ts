/**
 * Client realtime (socket.io-client) nối tới `apps/api`.
 *
 * Vai trò do token lúc kết nối quyết định (không đọc từ payload từng event):
 *  - host      → `hostToken` (localStorage của laptop)  → nhận `HostView`
 *  - projector → `projectorToken` (có trong HostView, truyền qua `?t=`) → `ProjectorView`
 *  - viewer    → `deviceToken` (localStorage của điện thoại) → `ViewerView`
 *
 * Server chỉ phát một event `view` (ảnh chụp đầy đủ, cả khi reconnect) và trả ack `ApiResult` cho lệnh.
 */
import { io, type Socket } from "socket.io-client";
import type { ApiErr, ApiResult, ConnectionStatus, ErrorCode, QuestionStatus, ReactionKind } from "@slides/shared";
import type { HostView } from "@slides/shared/views/host";
import type { ProjectorView } from "@slides/shared/views/projector";
import type { ViewerView } from "@slides/shared/views/viewer";
import { apiOrigin } from "./config";
import { getDeviceToken, getHostToken } from "./tokens";

const ACK_TIMEOUT_MS = 5000;
/** Mất kết nối quá lâu thì đổi "đang kết nối lại" thành "mất kết nối". */
const OFFLINE_AFTER_MS = 15000;
/** Lỗi bắt tay không thể tự khỏi bằng cách thử lại → dừng reconnect, báo cho UI. */
const FATAL_CONNECT_CODES: readonly ErrorCode[] = ["UNAUTHORIZED", "SESSION_NOT_FOUND"];

type Role = "host" | "projector" | "viewer";

type ClientHandlers<V> = {
  onView: (view: V) => void;
  onConnection: (status: ConnectionStatus) => void;
  onError?: (error: ApiErr) => void;
};

type Channel<V> = {
  send: <T = null>(event: string, payload?: unknown) => Promise<ApiResult<T>>;
  getView: () => V | null;
  disconnect: () => void;
};

const NOT_CONNECTED: ApiErr = { ok: false, code: "INTERNAL", message: "Đang mất kết nối. Thử lại khi kết nối được khôi phục." };

function toErrorCode(raw: unknown): ErrorCode | null {
  const candidate =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object" && "code" in raw && typeof raw.code === "string"
        ? raw.code
        : null;
  return candidate as ErrorCode | null;
}

function openChannel<V>(
  role: Role,
  sessionId: string,
  token: string,
  handlers: ClientHandlers<V>,
): Channel<V> {
  const socket: Socket = io(apiOrigin(), {
    auth: { sessionId, role, token },
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
  });

  let lastView: V | null = null;
  let offlineTimer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const clearOfflineTimer = () => {
    if (offlineTimer) clearTimeout(offlineTimer);
    offlineTimer = null;
  };
  const markDisconnected = () => {
    if (closed) return;
    handlers.onConnection("reconnecting");
    if (!offlineTimer) {
      offlineTimer = setTimeout(() => {
        offlineTimer = null;
        if (!closed && !socket.connected) handlers.onConnection("offline");
      }, OFFLINE_AFTER_MS);
    }
  };

  socket.on("connect", () => {
    clearOfflineTimer();
    handlers.onConnection("online");
  });

  socket.on("view", (view: V) => {
    lastView = view;
    handlers.onView(view);
  });

  socket.on("disconnect", (reason) => {
    // Server chủ động ngắt: socket.io không tự nối lại trong trường hợp này.
    if (reason === "io server disconnect" && !closed) socket.connect();
    markDisconnected();
  });

  socket.on("connect_error", (err: Error & { data?: unknown }) => {
    const code = toErrorCode(err.data) ?? toErrorCode(err.message);
    if (code && FATAL_CONNECT_CODES.includes(code)) {
      clearOfflineTimer();
      socket.disconnect();
      handlers.onError?.({ ok: false, code });
      return;
    }
    markDisconnected();
  });

  return {
    getView: () => lastView,
    send: <T>(event: string, payload?: unknown) =>
      new Promise<ApiResult<T>>((resolve) => {
        if (!socket.connected) return resolve(NOT_CONNECTED);
        socket.timeout(ACK_TIMEOUT_MS).emit(event, payload ?? {}, (err: Error | null, res: ApiResult<T>) => {
          if (err || !res) return resolve(NOT_CONNECTED);
          // Bỏ `message` của server (không Việt hóa) để UI luôn dùng `messageFor(code)`.
          resolve(res.ok ? res : { ok: false, code: res.code });
        });
      }),
    disconnect: () => {
      closed = true;
      clearOfflineTimer();
      socket.removeAllListeners();
      socket.close();
    },
  };
}

// ── Giảng viên ──────────────────────────────────────────────────────────────

export type HostActions = {
  next: () => Promise<ApiResult<null>>;
  prev: () => Promise<ApiResult<null>>;
  goTo: (slideId: string) => Promise<ApiResult<null>>;
  setQrVisible: (visible: boolean) => Promise<ApiResult<null>>;
  openQuiz: (quizId: string) => Promise<ApiResult<null>>;
  closeQuiz: () => Promise<ApiResult<null>>;
  revealQuiz: () => Promise<ApiResult<null>>;
  dismissQuiz: () => Promise<ApiResult<null>>;
  setQuestionStatus: (questionId: string, status: QuestionStatus) => Promise<ApiResult<null>>;
  endSession: () => Promise<ApiResult<null>>;
};

export type HostConnection = { actions: HostActions; disconnect: () => void };

const OK: ApiResult<null> = { ok: true, data: null };

const QUESTION_EVENTS: Partial<Record<QuestionStatus, string>> = {
  SHOWN: "show_question",
  HIDDEN: "hide_question",
  ANSWERED: "answer_question",
};

export function connectHost(
  sessionId: string,
  handlers: ClientHandlers<HostView>,
): HostConnection {
  const token = getHostToken(sessionId);
  if (!token) {
    // Không có token (laptop khác / đã xóa localStorage): không mở socket, báo lỗi quyền.
    queueMicrotask(() => handlers.onError?.({ ok: false, code: "UNAUTHORIZED" }));
    const denied = () => Promise.resolve<ApiResult<null>>({ ok: false, code: "UNAUTHORIZED" });
    return {
      actions: {
        next: denied,
        prev: denied,
        goTo: denied,
        setQrVisible: denied,
        openQuiz: denied,
        closeQuiz: denied,
        revealQuiz: denied,
        dismissQuiz: denied,
        setQuestionStatus: denied,
        endSession: denied,
      },
      disconnect: () => {},
    };
  }

  const ch = openChannel<HostView>("host", sessionId, token, handlers);
  const cmd = (event: string, payload?: unknown) => ch.send<null>(event, payload);

  /** Chuyển slide kề `offset` so với slide hiện tại (ở biên thì không làm gì). */
  const step = (offset: 1 | -1): Promise<ApiResult<null>> => {
    const view = ch.getView();
    if (!view) return Promise.resolve(NOT_CONNECTED);
    const target = view.slides.find((s) => s.order === view.currentSlide.order + offset);
    return target ? cmd("change_slide", { slideId: target.id }) : Promise.resolve(OK);
  };

  return {
    actions: {
      next: () => step(1),
      prev: () => step(-1),
      goTo: (slideId) => cmd("change_slide", { slideId }),
      setQrVisible: (visible) => cmd("toggle_qr", { visible }),
      openQuiz: (quizId) => cmd("open_quiz", { quizId }),
      closeQuiz: () => cmd("close_quiz"),
      revealQuiz: () => cmd("reveal_quiz"),
      dismissQuiz: () => cmd("dismiss_quiz"),
      setQuestionStatus: (questionId, status) => {
        const event = QUESTION_EVENTS[status];
        return event ? cmd(event, { questionId }) : Promise.resolve<ApiResult<null>>({ ok: false, code: "VALIDATION_FAILED" });
      },
      endSession: () => cmd("end_session"),
    },
    disconnect: ch.disconnect,
  };
}

// ── Máy chiếu ───────────────────────────────────────────────────────────────

export type ProjectorConnection = { disconnect: () => void };

export function connectProjector(
  sessionId: string,
  projectorToken: string,
  handlers: ClientHandlers<ProjectorView>,
): ProjectorConnection {
  const ch = openChannel<ProjectorView>("projector", sessionId, projectorToken, handlers);
  return { disconnect: ch.disconnect };
}

// ── Sinh viên ───────────────────────────────────────────────────────────────

export type ViewerActions = {
  react: (slideId: string, reaction: ReactionKind | null) => Promise<ApiResult<null>>;
  submitAnswer: (runId: string, optionId: string) => Promise<ApiResult<null>>;
  askQuestion: (text: string) => Promise<ApiResult<null>>;
};

export type ViewerConnection = { actions: ViewerActions; disconnect: () => void };

export function connectViewer(sessionId: string, handlers: ClientHandlers<ViewerView>): ViewerConnection {
  const ch = openChannel<ViewerView>("viewer", sessionId, getDeviceToken(), handlers);
  return {
    actions: {
      react: (slideId, kind) => ch.send<null>("react", { slideId, kind }),
      submitAnswer: (runId, optionId) => ch.send<null>("submit_answer", { runId, optionId }),
      askQuestion: (text) => ch.send<null>("ask_question", { text }),
    },
    disconnect: ch.disconnect,
  };
}
