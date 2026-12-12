import { ReactionKindSchema } from "@slides/shared";
import type { ApiResult } from "@slides/shared";
import type { Server, Socket } from "socket.io";
import { z } from "zod";
import type { Config } from "../config.js";
import type { Db } from "../db.js";
import { ApiException, failure } from "../errors.js";
import { originFromHeaders } from "../http/web.js";
import { toHostView } from "./projections/host.js";
import { toProjectorView } from "./projections/projector.js";
import { toViewerView } from "./projections/viewer.js";
import type { SessionService } from "./service.js";
import { loadSnapshot } from "./snapshot.js";
import { safeEqual } from "./tokens.js";

export type Role = "host" | "projector" | "viewer";

type SocketData = { role: Role; sessionId: string; participantId?: string };

const room = (sessionId: string, role: Role) => `session:${sessionId}:${role}`;

const AuthSchema = z.object({
  sessionId: z.string().min(1).max(100),
  role: z.enum(["host", "projector", "viewer"]),
  token: z.string().min(8).max(200),
});

/** Gộp các lần phát view dồn dập (biểu cảm, vào lớp) nhưng vẫn phát ngay lần đầu. */
const COALESCE_MS = 100;

type FlushState = { inflight: Promise<void> | null; dirty: boolean; cooling: NodeJS.Timeout | null };

class Broadcaster {
  private readonly states = new Map<string, FlushState>();
  /** Origin web quan sát được từ handshake của host/projector (chỉ dùng khi không cấu hình PUBLIC_WEB_URL). */
  private readonly origins = new Map<string, string>();

  constructor(
    private readonly io: Server,
    private readonly db: Db,
    private readonly config: Config,
    private readonly clock: () => number,
  ) {}

  setObservedOrigin(id: string, origin: string): void {
    this.origins.set(id, origin);
  }

  /** PUBLIC_WEB_URL/RENDER_EXTERNAL_URL nếu có; không thì origin thực tế của host/projector; cuối cùng mặc định dev. */
  private webUrl(id: string): string {
    return this.config.publicWebUrlExplicit ? this.config.publicWebUrl : (this.origins.get(id) ?? this.config.publicWebUrl);
  }

  private state(id: string): FlushState {
    let st = this.states.get(id);
    if (!st) {
      st = { inflight: null, dirty: false, cooling: null };
      this.states.set(id, st);
    }
    return st;
  }

  schedule(id: string): void {
    const st = this.state(id);
    if (st.inflight || st.cooling) {
      st.dirty = true;
      return;
    }
    this.start(id, st);
  }

  /** Phát ngay (dùng cho lệnh của giảng viên để ack luôn đến sau khi view đã đi). */
  async flushNow(id: string): Promise<void> {
    const st = this.state(id);
    if (st.inflight && !st.dirty) {
      await st.inflight;
      return;
    }
    if (st.cooling) {
      clearTimeout(st.cooling);
      st.cooling = null;
    }
    st.dirty = false;
    if (st.inflight) await st.inflight;
    this.start(id, st);
    await st.inflight;
  }

  private start(id: string, st: FlushState): void {
    st.dirty = false;
    st.inflight = this.flush(id)
      .catch((e: unknown) => {
        if (!(e instanceof ApiException)) console.error("[realtime] flush failed:", e instanceof Error ? e.message : e);
      })
      .finally(() => {
        st.inflight = null;
        st.cooling = setTimeout(() => {
          st.cooling = null;
          if (st.dirty) this.start(id, st);
          else this.states.delete(id);
        }, COALESCE_MS);
        st.cooling.unref();
      });
  }

  private async flush(id: string): Promise<void> {
    const snap = await loadSnapshot(this.db, id);
    const viewers = await this.io.in(room(id, "viewer")).fetchSockets();
    const online = new Set<string>();
    for (const s of viewers) {
      const pid = (s.data as SocketData).participantId;
      if (pid) online.add(pid);
    }
    this.io.to(room(id, "host")).emit("view", toHostView(snap, { onlineCount: online.size }));
    this.io
      .to(room(id, "projector"))
      .emit("view", toProjectorView(snap, { publicWebUrl: this.webUrl(id) }));
    const now = this.clock();
    for (const s of viewers) {
      const pid = (s.data as SocketData).participantId;
      if (pid) this.io.to(s.id).emit("view", toViewerView(snap, pid, now));
    }
  }

  /** View đầu tiên cho riêng một socket vừa kết nối. */
  async sendInitial(socket: Socket): Promise<void> {
    const data = socket.data as SocketData;
    const snap = await loadSnapshot(this.db, data.sessionId);
    if (data.role === "host") {
      const viewers = await this.io.in(room(data.sessionId, "viewer")).fetchSockets();
      const online = new Set(viewers.map((s) => (s.data as SocketData).participantId));
      socket.emit("view", toHostView(snap, { onlineCount: online.size }));
    } else if (data.role === "projector") {
      socket.emit("view", toProjectorView(snap, { publicWebUrl: this.webUrl(data.sessionId) }));
    } else if (data.participantId) {
      socket.emit("view", toViewerView(snap, data.participantId, this.clock()));
    }
  }
}

const toErr = (e: unknown): ApiResult<never> => {
  if (e instanceof ApiException) return failure(e.code);
  console.error("[realtime] handler failed:", e instanceof Error ? e.message : e);
  return failure("INTERNAL");
};

export function attachRealtime(
  io: Server,
  deps: { db: Db; service: SessionService; config: Config; clock?: () => number },
): { broadcaster: Broadcaster } {
  const { db, service, config } = deps;
  const clock = deps.clock ?? Date.now;
  const broadcaster = new Broadcaster(io, db, config, clock);
  service.onChange((id) => broadcaster.schedule(id));

  // ── Xác thực ở handshake: vai trò suy ra từ token, không tin client ──
  io.use(async (socket, next) => {
    try {
      const parsed = AuthSchema.safeParse(socket.handshake.auth);
      if (!parsed.success) throw new ApiException("UNAUTHORIZED");
      const { sessionId, role, token } = parsed.data;
      const row = await db.session.findUnique({
        where: { id: sessionId },
        select: { hostToken: true, projectorToken: true },
      });
      if (!row) throw new ApiException("SESSION_NOT_FOUND");
      const data: SocketData = { role, sessionId };
      if (role === "host") {
        if (!safeEqual(token, row.hostToken)) throw new ApiException("UNAUTHORIZED");
      } else if (role === "projector") {
        if (!safeEqual(token, row.projectorToken)) throw new ApiException("UNAUTHORIZED");
      } else {
        data.participantId = await service.joinParticipant(sessionId, token);
      }
      if (role !== "viewer" && config.serveWeb && !config.publicWebUrlExplicit) {
        // Token host/projector đã hợp lệ → tin origin của họ để QR trỏ đúng địa chỉ họ đang dùng.
        const origin = originFromHeaders(socket.handshake.headers, (socket.request.socket as { encrypted?: boolean }).encrypted === true);
        if (origin) broadcaster.setObservedOrigin(sessionId, origin);
      }
      Object.assign(socket.data, data);
      next();
    } catch (e) {
      const code = e instanceof ApiException ? e.code : "INTERNAL";
      if (code === "INTERNAL") console.error("[realtime] auth failed:", e instanceof Error ? e.message : e);
      next(Object.assign(new Error(code), { data: { code } }));
    }
  });

  /** Đăng ký 1 sự kiện: kiểm vai trò TRƯỚC, rồi validate payload, rồi chạy, rồi ack. */
  function on<S extends z.ZodType>(
    socket: Socket,
    event: string,
    allowed: Role,
    schema: S,
    run: (input: z.infer<S>, data: SocketData) => Promise<unknown>,
    opts: { flush?: boolean } = {},
  ): void {
    socket.on(event, async (payload: unknown, ack?: unknown) => {
      const reply = typeof ack === "function" ? (ack as (r: ApiResult<unknown>) => void) : () => {};
      const data = socket.data as SocketData;
      try {
        if (data.role !== allowed) throw new ApiException("FORBIDDEN");
        const input = schema.safeParse(payload ?? {});
        if (!input.success) throw new ApiException("VALIDATION_FAILED");
        const result = await run(input.data, data);
        if (opts.flush) await broadcaster.flushNow(data.sessionId);
        reply({ ok: true, data: result ?? null });
      } catch (e) {
        reply(toErr(e));
      }
    });
  }

  const Id = z.string().min(1).max(100);
  const None = z.object({}).passthrough();

  io.on("connection", (socket) => {
    const data = socket.data as SocketData;
    void socket.join(room(data.sessionId, data.role));

    // ── Giảng viên ──
    const h = { flush: true };
    on(socket, "change_slide", "host", z.object({ slideId: Id }), (i, d) => service.changeSlide(d.sessionId, i.slideId), h);
    on(socket, "toggle_qr", "host", z.object({ visible: z.boolean() }), (i, d) => service.setQrVisible(d.sessionId, i.visible), h);
    on(socket, "open_quiz", "host", z.object({ quizId: Id }), (i, d) => service.openQuiz(d.sessionId, i.quizId), h);
    on(socket, "close_quiz", "host", None, (_i, d) => service.advanceQuiz(d.sessionId, "OPEN"), h);
    on(socket, "reveal_quiz", "host", None, (_i, d) => service.advanceQuiz(d.sessionId, "CLOSED"), h);
    on(socket, "dismiss_quiz", "host", None, (_i, d) => service.dismissQuiz(d.sessionId), h);
    on(socket, "show_question", "host", z.object({ questionId: Id }), (i, d) => service.setQuestionStatus(d.sessionId, i.questionId, "SHOWN"), h);
    on(socket, "hide_question", "host", z.object({ questionId: Id }), (i, d) => service.setQuestionStatus(d.sessionId, i.questionId, "HIDDEN"), h);
    on(socket, "answer_question", "host", z.object({ questionId: Id }), (i, d) => service.setQuestionStatus(d.sessionId, i.questionId, "ANSWERED"), h);
    on(socket, "end_session", "host", None, (_i, d) => service.endSession(d.sessionId), h);

    // ── Sinh viên ──
    const pid = (d: SocketData) => d.participantId ?? "";
    on(socket, "submit_answer", "viewer", z.object({ runId: Id, optionId: Id }), (i, d) => service.submitAnswer(d.sessionId, pid(d), i.runId, i.optionId));
    on(socket, "ask_question", "viewer", z.object({ text: z.string().max(2000) }), (i, d) => service.askQuestion(d.sessionId, pid(d), i.text));
    on(socket, "react", "viewer", z.object({ slideId: Id, kind: ReactionKindSchema.nullable() }), (i, d) => service.react(d.sessionId, pid(d), i.slideId, i.kind));
    on(socket, "get_slide", "viewer", z.object({ slideId: Id }), (i, d) => service.getPublicSlide(d.sessionId, i.slideId));

    void broadcaster.sendInitial(socket).catch(() => undefined);
    if (data.role === "viewer") service.touch(data.sessionId);
    socket.on("disconnect", () => {
      if (data.role === "viewer") service.touch(data.sessionId);
    });
  });

  return { broadcaster };
}
