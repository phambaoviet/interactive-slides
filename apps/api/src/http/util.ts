import type { ApiResult } from "@slides/shared";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { MulterError } from "multer";
import { z } from "zod";
import { ApiException, HTTP_STATUS, failure } from "../errors.js";

/** Bọc handler: trả `{ ok: true, data }`; lỗi nghiệp vụ → `{ ok: false, code }` với HTTP status tương ứng. */
export const route =
  (fn: (req: Request) => Promise<unknown>): RequestHandler =>
  async (req, res, next) => {
    try {
      const data = await fn(req);
      const body: ApiResult<unknown> = { ok: true, data: data ?? null };
      res.json(body);
    } catch (e) {
      next(e);
    }
  };

export function parseBody<S extends z.ZodType>(schema: S, body: unknown): z.infer<S> {
  const r = schema.safeParse(body);
  if (!r.success) throw new ApiException("VALIDATION_FAILED");
  return r.data;
}

export const param = (req: Request, name: string): string => {
  const v = req.params[name];
  if (typeof v !== "string" || v.length === 0 || v.length > 100) throw new ApiException("VALIDATION_FAILED");
  return v;
};

/** Middleware lỗi cuối cùng: mọi lỗi thành `{ ok: false, code }`. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  let result = failure("INTERNAL");
  if (err instanceof ApiException) {
    result = failure(err.code, err.code === "INTERNAL" ? undefined : err.message === err.code ? undefined : err.message);
  } else if (err instanceof MulterError) {
    result = failure(err.code === "LIMIT_FILE_SIZE" ? "PPTX_TOO_LARGE" : "VALIDATION_FAILED");
  } else if (typeof err === "object" && err !== null && (err as { type?: string }).type?.startsWith("entity.")) {
    result = failure("VALIDATION_FAILED");
  } else {
    console.error("[http] unhandled:", err instanceof Error ? err.message : err);
  }
  res.status(HTTP_STATUS[result.code]).json(result);
}
