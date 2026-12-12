import { GoogleGenAI } from '@google/genai';
import { ApiException } from '../errors.js';

export type AiRequest = {
  system: string;
  prompt: string;
  /** JSON Schema mô tả đầu ra (Structured Output). */
  jsonSchema: unknown;
  signal: AbortSignal;
};

/** Cổng duy nhất ra ngoài tới nhà cung cấp AI; test thay bằng bản giả. Trả về chuỗi JSON thô. */
export interface AiModel {
  generateJson(req: AiRequest): Promise<string>;
}

export class GeminiModel implements AiModel {
  private readonly client: GoogleGenAI;

  constructor(apiKey: string, private readonly model: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async generateJson(req: AiRequest): Promise<string> {
    const res = await this.client.models.generateContent({
      model: this.model,
      contents: req.prompt,
      config: {
        systemInstruction: req.system,
        responseMimeType: 'application/json',
        responseSchema: req.jsonSchema,
        temperature: 0.6,
        thinkingConfig: { thinkingBudget: 0 },
        abortSignal: req.signal,
      },
    });
    const text = res.text;
    if (!text)
      throw new ApiException('AI_FAILED', 'Mô hình không trả về nội dung');
    return text;
  }
}

/** Dùng khi chưa cấu hình GEMINI_API_KEY. */
export class UnavailableModel implements AiModel {
  async generateJson(): Promise<string> {
    throw new ApiException('AI_FAILED', 'Chưa cấu hình GEMINI_API_KEY');
  }
}
