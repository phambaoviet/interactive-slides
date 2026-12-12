import cors from "cors";
import express from "express";
import type { Express } from "express";
import type { AiService } from "./ai/service.js";
import type { Config } from "./config.js";
import type { Db } from "./db.js";
import { DeckStore } from "./decks.js";
import { aiRouter } from "./http/ai.js";
import { contentRouter } from "./http/content.js";
import { importRouter } from "./http/import.js";
import { sessionsRouter } from "./http/sessions.js";
import { errorHandler } from "./http/util.js";
import { mountWeb } from "./http/web.js";
import type { SessionService } from "./session/service.js";

export type AppDeps = { db: Db; config: Config; ai: AiService; service: SessionService };

export const corsOrigin = (config: Config) => config.corsOrigins ?? true;

export function createApp(deps: AppDeps): Express {
  const { db, config, ai, service } = deps;
  const store = new DeckStore(db);
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: corsOrigin(config), allowedHeaders: ["content-type", "x-device-token"] }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, data: { status: "up" } });
  });
  app.use("/api", contentRouter(store));
  app.use("/api", sessionsRouter({ db, service }));
  app.use("/api", importRouter());
  app.use("/api", aiRouter({ db, store, ai }));
  app.use("/api", (_req, res) => {
    res.status(404).json({ ok: false, code: "NOT_FOUND" });
  });
  mountWeb(app, config);
  app.use(errorHandler);
  return app;
}

