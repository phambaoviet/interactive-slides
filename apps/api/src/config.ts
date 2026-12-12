import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const emptyToUndefined = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

const EnvSchema = z.object({
  DATABASE_URL: z.string().min(1, 'Thiếu DATABASE_URL'),
  GEMINI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  GEMINI_MODEL: z.preprocess(
    emptyToUndefined,
    z.string().default('gemini-3.1-flash-lite')
  ),
  AI_TIMEOUT_MS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().default(30_000)
  ),
  PORT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(0).max(65535).default(3001)
  ),
  /** Địa chỉ công khai của web (QR/link vào lớp). Bỏ trống: dùng RENDER_EXTERNAL_URL, rồi tới Host của request (production). */
  PUBLIC_WEB_URL: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Render tự đặt biến này (https://<tên>.onrender.com). */
  RENDER_EXTERNAL_URL: z.preprocess(emptyToUndefined, z.string().optional()),
  NODE_ENV: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Thư mục web đã build; mặc định apps/web/dist. */
  WEB_DIST_DIR: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Danh sách origin phân tách bằng dấu phẩy; bỏ trống = cho mọi origin (demo LAN). */
  CORS_ORIGINS: z.preprocess(emptyToUndefined, z.string().optional()),
});

export type Config = {
  databaseUrl: string;
  geminiApiKey: string | undefined;
  geminiModel: string;
  aiTimeoutMs: number;
  port: number;
  /** Origin dùng tạo link/QR vào lớp (không có dấu / cuối). */
  publicWebUrl: string;
  /** true khi PUBLIC_WEB_URL hoặc RENDER_EXTERNAL_URL được cấu hình rõ ràng. */
  publicWebUrlExplicit: boolean;
  corsOrigins: string[] | null;
  /** production: Express phục vụ luôn giao diện đã build + fallback SPA. */
  serveWeb: boolean;
  webDistDir: string;
};

const DEV_WEB_URL = 'http://localhost:5173';
const stripSlash = (u: string) => u.replace(/\/+$/, '');

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const e = EnvSchema.parse(env);
  return {
    databaseUrl: e.DATABASE_URL,
    geminiApiKey: e.GEMINI_API_KEY,
    geminiModel: e.GEMINI_MODEL,
    aiTimeoutMs: e.AI_TIMEOUT_MS,
    port: e.PORT,
    publicWebUrl: stripSlash(e.PUBLIC_WEB_URL ?? e.RENDER_EXTERNAL_URL ?? DEV_WEB_URL),
    publicWebUrlExplicit: Boolean(e.PUBLIC_WEB_URL ?? e.RENDER_EXTERNAL_URL),
    serveWeb: e.NODE_ENV === 'production',
    webDistDir: e.WEB_DIST_DIR ?? fileURLToPath(new URL('../../web/dist', import.meta.url)),
    corsOrigins: e.CORS_ORIGINS
      ? e.CORS_ORIGINS.split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : null,
  };
}
