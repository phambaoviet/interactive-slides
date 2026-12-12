import { existsSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import type { Express, Request, Response, NextFunction } from "express";
import type { IncomingHttpHeaders } from "node:http";
import type { Config } from "../config.js";

const BACKEND_PREFIXES = ["/api", "/socket.io"];
const isBackendPath = (path: string) => BACKEND_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * Production: phục vụ giao diện đã build (apps/web/dist) từ cùng một server.
 * - /assets/* có hash trong tên → cache lâu dài; index.html → không cache để lấy bản mới sau mỗi lần deploy.
 * - GET/HEAD không thuộc /api hoặc /socket.io và không phải tệp tĩnh → index.html (React Router xử lý /join, /s/:id/...).
 * Gọi SAU các route /api để không che chúng.
 */
export function mountWeb(app: Express, config: Pick<Config, "serveWeb" | "webDistDir">): void {
  if (!config.serveWeb) return;
  const indexHtml = join(config.webDistDir, "index.html");
  if (!existsSync(indexHtml)) {
    console.warn(`[web] NODE_ENV=production nhưng không thấy ${indexHtml}; chạy "pnpm build" trước. Chỉ phục vụ API.`);
    return;
  }
  app.use(
    express.static(config.webDistDir, {
      index: false,
      setHeaders: (res, filePath) => {
        const hashed = /[\\/]assets[\\/]/.test(filePath);
        res.setHeader("Cache-Control", hashed ? "public, max-age=31536000, immutable" : "no-cache");
      },
    }),
  );
  app.use((req: Request, res: Response, next: NextFunction) => {
    if ((req.method !== "GET" && req.method !== "HEAD") || isBackendPath(req.path)) return next();
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(indexHtml, (err) => (err ? next(err) : undefined));
  });
}

const HOST_RE = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.split(",")[0]?.trim();

/**
 * Origin mà trình duyệt đang dùng, suy ra từ header của request (đứng sau proxy như Render:
 * x-forwarded-host/proto; không có proxy: Host). Trả null nếu header thiếu hoặc không hợp lệ.
 */
export function originFromHeaders(headers: IncomingHttpHeaders, encrypted = false): string | null {
  const host = first(headers["x-forwarded-host"]) ?? first(headers.host);
  if (!host || !HOST_RE.test(host)) return null;
  const proto = (first(headers["x-forwarded-proto"]) ?? (encrypted ? "https" : "http")).toLowerCase();
  if (proto !== "http" && proto !== "https") return null;
  return `${proto}://${host}`;
}
