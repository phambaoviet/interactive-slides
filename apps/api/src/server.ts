import { createServer as createHttpServer } from "node:http";
import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { AiService } from "./ai/service.js";
import { GeminiModel, UnavailableModel, type AiModel } from "./ai/model.js";
import { StructuredAi } from "./ai/structured.js";
import { corsOrigin, createApp } from "./app.js";
import type { Config } from "./config.js";
import type { Db } from "./db.js";
import { attachRealtime } from "./session/realtime.js";
import { SessionService } from "./session/service.js";

export type ServerDeps = {
  db: Db;
  config: Config;
  /** Thay bằng bản giả trong test; mặc định Gemini (hoặc "không khả dụng" nếu thiếu khóa). */
  aiModel?: AiModel;
  clock?: () => number;
};

export type AppServer = {
  httpServer: HttpServer;
  io: Server;
  service: SessionService;
  close: () => Promise<void>;
};

export function createServer(deps: ServerDeps): AppServer {
  const { db, config } = deps;
  const model =
    deps.aiModel ?? (config.geminiApiKey ? new GeminiModel(config.geminiApiKey, config.geminiModel) : new UnavailableModel());
  const ai = new AiService(new StructuredAi(model, config.aiTimeoutMs));
  const service = new SessionService(db, deps.clock);
  const app = createApp({ db, config, ai, service });
  const httpServer = createHttpServer(app);
  const io = new Server(httpServer, {
    cors: { origin: corsOrigin(config) },
    maxHttpBufferSize: 64 * 1024,
  });
  attachRealtime(io, { db, service, config, ...(deps.clock ? { clock: deps.clock } : {}) });
  return {
    httpServer,
    io,
    service,
    close: async () => {
      await io.close();
      if (httpServer.listening) await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    },
  };
}
