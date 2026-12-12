import type { AddressInfo } from "node:net";
import type { ApiResult } from "@slides/shared";
import { io as connectSocket, type Socket } from "socket.io-client";
import type { AiModel, AiRequest } from "../ai/model.js";
import type { Config } from "../config.js";
import { createDb, type Db } from "../db.js";
import { createServer, type AppServer } from "../server.js";
import { seedTicketBox, TICKETBOX_DECK_ID } from "../seed.js";
import { testDatabaseUrl } from "./db-url.js";

export const WEB_URL = "http://web.test";

export class FakeClock {
  constructor(public now = Date.now()) {}
  readonly fn = () => this.now;
  advance(ms: number): void {
    this.now += ms;
  }
}

/** Model AI giả: ghi lại mọi request, trả về chuỗi do `handler` quyết định. */
export class FakeAiModel implements AiModel {
  readonly calls: AiRequest[] = [];
  constructor(public handler: (req: AiRequest, n: number) => string | Promise<string> = () => "{}") {}
  async generateJson(req: AiRequest): Promise<string> {
    this.calls.push(req);
    return this.handler(req, this.calls.length);
  }
}

export type View = Record<string, any>;

/** Bao socket.io-client: lưu mọi `view` nhận được để test kiểm tra rò rỉ. */
export class TestClient {
  readonly views: View[] = [];
  private waiters: Array<{ pred: (v: View) => boolean; resolve: (v: View) => void }> = [];

  constructor(readonly socket: Socket) {
    socket.on("view", (v: View) => {
      this.views.push(v);
      this.waiters = this.waiters.filter((w) => {
        if (!w.pred(v)) return true;
        w.resolve(v);
        return false;
      });
    });
  }

  get last(): View {
    const v = this.views.at(-1);
    if (!v) throw new Error("Chưa nhận view nào");
    return v;
  }

  /** Chờ view thỏa điều kiện (kiểm cả view mới nhất đã có sẵn). */
  waitFor(pred: (v: View) => boolean, timeoutMs = 4000): Promise<View> {
    const latest = this.views.at(-1);
    if (latest && pred(latest)) return Promise.resolve(latest);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`Hết giờ chờ view; view cuối: ${JSON.stringify(this.views.at(-1))?.slice(0, 400)}`)),
        timeoutMs,
      );
      this.waiters.push({
        pred,
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
      });
    });
  }

  emit<T = unknown>(event: string, payload?: unknown): Promise<ApiResult<T>> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Không có ack cho "${event}"`)), 4000);
      this.socket.emit(event, payload, (res: ApiResult<T>) => {
        clearTimeout(timer);
        resolve(res);
      });
    });
  }

  close(): void {
    this.socket.close();
  }
}

export type Harness = {
  db: Db;
  server: AppServer;
  baseUrl: string;
  clock: FakeClock;
  ai: FakeAiModel;
  /** Tạo phiên LIVE từ bài TicketBox và đọc token (chỉ test mới được đọc DB trực tiếp). */
  newSession: (deckId?: string) => Promise<{
    sessionId: string;
    hostToken: string;
    projectorToken: string;
    joinCode: string;
  }>;
  connect: (sessionId: string, role: "host" | "projector" | "viewer", token: string) => Promise<TestClient>;
  /** Kết nối nhưng mong đợi bị từ chối: trả về mã lỗi. */
  connectError: (sessionId: string, role: string, token: string) => Promise<string>;
  stop: () => Promise<void>;
};

export async function startHarness(opts: { config?: Partial<Config>; useRealAiGate?: boolean } = {}): Promise<Harness> {
  const db = createDb(testDatabaseUrl());
  await db.$executeRawUnsafe(`TRUNCATE "Deck" CASCADE`);
  await seedTicketBox(db);

  const clock = new FakeClock();
  const ai = new FakeAiModel();
  const config: Config = {
    databaseUrl: testDatabaseUrl(),
    geminiApiKey: undefined,
    geminiModel: "fake",
    aiTimeoutMs: 2000,
    port: 0,
    publicWebUrl: WEB_URL,
    publicWebUrlExplicit: true,
    corsOrigins: null,
    serveWeb: false,
    webDistDir: "",
    ...opts.config,
  };
  const server = createServer({
    db,
    config,
    clock: clock.fn,
    ...(opts.useRealAiGate ? {} : { aiModel: ai }),
  });
  await new Promise<void>((resolve) => server.httpServer.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${(server.httpServer.address() as AddressInfo).port}`;
  const clients: TestClient[] = [];

  const open = (sessionId: string, role: string, token: string) =>
    connectSocket(baseUrl, {
      auth: { sessionId, role, token },
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
    });

  return {
    db,
    server,
    baseUrl,
    clock,
    ai,
    newSession: async (deckId = TICKETBOX_DECK_ID) => {
      // Mỗi test một phiên mới: kết thúc phiên LIVE còn sót của bài này.
      await db.session.updateMany({ where: { deckId, status: "LIVE" }, data: { status: "ENDED", endedAt: new Date() } });
      const created = await server.service.createSession(deckId);
      const row = await db.session.findUniqueOrThrow({ where: { id: created.sessionId } });
      return { ...created, projectorToken: row.projectorToken };
    },
    connect: async (sessionId, role, token) => {
      const socket = open(sessionId, role, token);
      const client = new TestClient(socket);
      clients.push(client);
      await new Promise<void>((resolve, reject) => {
        socket.once("connect", () => resolve());
        socket.once("connect_error", (e) => reject(e));
      });
      await client.waitFor(() => true);
      return client;
    },
    connectError: (sessionId, role, token) =>
      new Promise<string>((resolve, reject) => {
        const socket = open(sessionId, role, token);
        socket.once("connect", () => {
          socket.close();
          reject(new Error("Kết nối lẽ ra phải bị từ chối"));
        });
        socket.once("connect_error", (e) => {
          socket.close();
          resolve(e.message);
        });
      }),
    stop: async () => {
      for (const c of clients) c.close();
      await server.close();
      await db.$disconnect();
    },
  };
}

export const deviceToken = (n: number) => `device-token-${n}-abcdefghijkl`;
