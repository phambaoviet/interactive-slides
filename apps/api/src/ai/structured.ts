import { z } from "zod";
import { ApiException } from "../errors.js";
import type { AiModel } from "./model.js";

export type StructuredRequest<T> = {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  /** JSON Schema gửi cho nhà cung cấp; mặc định suy ra từ `schema`. */
  jsonSchema?: unknown;
};

const MAX_ATTEMPTS = 2;

/** Chuẩn hóa JSON Schema của Zod cho Gemini (bỏ `$schema`). */
export function toProviderSchema(schema: z.ZodType): unknown {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { io: "input" }) as Record<string, unknown>;
  return rest;
}

/**
 * Gọi AI và ép đầu ra khớp Zod: hết giờ → AI_TIMEOUT; lỗi nhà cung cấp hoặc sai schema
 * (sau 1 lần thử lại có kèm lý do lỗi) → AI_FAILED. Không bao giờ trả dữ liệu chưa validate.
 */
export class StructuredAi {
  constructor(
    private readonly model: AiModel,
    private readonly timeoutMs: number,
  ) {}

  async generate<T>(req: StructuredRequest<T>): Promise<T> {
    const jsonSchema = req.jsonSchema ?? toProviderSchema(req.schema);
    let prompt = req.prompt;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const text = await this.call(req.system, prompt, jsonSchema);
      const problem = this.check(text, req.schema);
      if (problem.ok) return problem.data;
      prompt = `${req.prompt}\n\n[Lần trước đầu ra không hợp lệ: ${problem.reason}. Hãy trả JSON đúng cấu trúc yêu cầu.]`;
    }
    throw new ApiException("AI_FAILED", "AI trả về dữ liệu không hợp lệ");
  }

  private async call(system: string, prompt: string, jsonSchema: unknown): Promise<string> {
    const ctrl = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        ctrl.abort();
        reject(new ApiException("AI_TIMEOUT"));
      }, this.timeoutMs);
    });
    try {
      // race: một model giả/chậm không tôn trọng AbortSignal vẫn bị cắt đúng hạn.
      return await Promise.race([this.model.generateJson({ system, prompt, jsonSchema, signal: ctrl.signal }), timeout]);
    } catch (e) {
      if (e instanceof ApiException) throw e;
      throw new ApiException("AI_FAILED", e instanceof Error ? e.message : undefined);
    } finally {
      clearTimeout(timer);
      // Tránh unhandled rejection nếu model trả lời sau khi đã hết giờ.
      timeout.catch(() => undefined);
    }
  }

  private check<T>(text: string, schema: z.ZodType<T>): { ok: true; data: T } | { ok: false; reason: string } {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return { ok: false, reason: "không phải JSON hợp lệ" };
    }
    const parsed = schema.safeParse(raw);
    if (parsed.success) return { ok: true, data: parsed.data };
    const reason = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".") || "(gốc)"}: ${i.message}`)
      .join("; ");
    return { ok: false, reason };
  }
}
