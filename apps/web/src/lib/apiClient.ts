/**
 * Client REST gọi `apps/api` (`/api/*`). Mọi phản hồi là `ApiResult<T>`; lỗi nghiệp vụ
 * được ném thành `ApiError(code)` để TanStack Query / các trang hiển thị bằng `errorText`.
 */
import type {
  ApiResult,
  Deck,
  DeckSummary,
  DraftDeck,
  IdeaRequest,
  NotesAiAction,
  Quiz,
  SlideContent,
} from "@slides/shared";
import { apiBase } from "./config";
import { ApiError } from "./errors";
import { saveHostToken } from "./tokens";

const NETWORK_MESSAGE = "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";

type RequestOptions = {
  body?: unknown;
  form?: FormData;
  headers?: Record<string, string>;
};

async function rawRequest<T>(method: string, path: string, opts: RequestOptions = {}): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { ...opts.headers };
  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form; // trình duyệt tự đặt content-type + boundary
  } else if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  try {
    const res = await fetch(`${apiBase()}${path}`, { method, headers, body });
    const json: unknown = await res.json().catch(() => null);
    if (json && typeof json === "object" && "ok" in json) return json as ApiResult<T>;
    return { ok: false, code: "INTERNAL" };
  } catch {
    throw new ApiError("INTERNAL", NETWORK_MESSAGE);
  }
}

async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const result = await rawRequest<T>(method, path, opts);
  if (!result.ok) throw new ApiError(result.code);
  return result.data;
}

// ── Bài giảng ────────────────────────────────────────────────────────────────

export type DeckDetail = { deck: Deck; liveSessionId: string | null };

export const listDecks = () => request<DeckSummary[]>("GET", "/decks");

export const getDeck = (id: string) => request<DeckDetail>("GET", `/decks/${encodeURIComponent(id)}`);

export const createBlankDeck = () => request<{ id: string }>("POST", "/decks", { body: {} });

export const createDeckFromDraft = (draft: DraftDeck, keptIndexes: number[]) =>
  request<{ id: string }>("POST", "/decks", { body: { draft, keptIndexes } });

export const saveDeck = (deck: Deck) =>
  request<Deck>("PUT", `/decks/${encodeURIComponent(deck.id)}`, {
    body: {
      title: deck.title,
      slides: deck.slides.map((s) => ({ id: s.id, content: s.content, notes: s.notes })),
    },
  });

export const deleteDeck = (deckId: string) =>
  request<null>("DELETE", `/decks/${encodeURIComponent(deckId)}`).then(() => undefined);

// ── AI & nhập liệu ───────────────────────────────────────────────────────────

export const generateFromIdea = (req: IdeaRequest) => request<DraftDeck>("POST", "/ai/generate-slides", { body: req });

export const generateFromPaste = (text: string) => request<DraftDeck>("POST", "/ai/paste-to-slides", { body: { text } });

export function importPptx(file: File): Promise<DraftDeck> {
  const form = new FormData();
  form.append("file", file);
  return request<DraftDeck>("POST", "/import/pptx", { form });
}

export async function aiNotes(content: SlideContent, notes: string, action: NotesAiAction): Promise<string> {
  const out = await request<{ notes: string }>("POST", "/ai/rewrite-slide", {
    body: { content, notes, action, target: "notes" },
  });
  return out.notes;
}

// ── Quiz ─────────────────────────────────────────────────────────────────────

/** Phần của `Quiz` mà server nhận khi lưu/duyệt (`QuizDraftBody`). */
function quizBody(quiz: Quiz) {
  return {
    sourceSlideId: quiz.sourceSlideId,
    question: quiz.question,
    options: quiz.options,
    correctOptionId: quiz.correctOptionId,
    explanation: quiz.explanation,
  };
}

export const listQuizzes = (deckId: string) => request<Quiz[]>("GET", `/decks/${encodeURIComponent(deckId)}/quizzes`);

export const generateQuizzes = (deckId: string, slideIds: string[]) =>
  request<Quiz[]>("POST", "/ai/generate-quiz", { body: { deckId, slideIds } });

export const createManualQuiz = (deckId: string, sourceSlideId: string) =>
  request<Quiz>("POST", `/decks/${encodeURIComponent(deckId)}/quizzes`, { body: { sourceSlideId } });

/** Lưu nháp: server không bắt buộc hợp lệ khi quiz còn DRAFT. */
export const updateQuiz = (quiz: Quiz) =>
  request<Quiz>("PATCH", `/quizzes/${encodeURIComponent(quiz.id)}`, { body: quizBody(quiz) });

export const approveQuiz = (quiz: Quiz) =>
  request<Quiz>("POST", `/quizzes/${encodeURIComponent(quiz.id)}/approve`, { body: quizBody(quiz) });

export const regenerateQuiz = (id: string) => request<Quiz>("POST", `/quizzes/${encodeURIComponent(id)}/regenerate`);

export const deleteQuiz = (id: string) =>
  request<null>("DELETE", `/quizzes/${encodeURIComponent(id)}`).then(() => undefined);

// ── Phiên trình chiếu ────────────────────────────────────────────────────────

export type CreatedSession = { sessionId: string; joinCode: string };

/** Tạo phiên; `hostToken` chỉ được trả một lần nên lưu ngay vào `localStorage` của laptop. */
export async function createSession(deckId: string): Promise<CreatedSession> {
  const out = await request<{ sessionId: string; hostToken: string; joinCode: string }>("POST", "/sessions", {
    body: { deckId },
  });
  saveHostToken(out.sessionId, out.hostToken);
  return { sessionId: out.sessionId, joinCode: out.joinCode };
}

/** Tra mã vào lớp; giữ nguyên kiểu `ApiResult` để màn Join tự hiển thị lỗi tại chỗ. */
export async function lookupJoinCode(code: string): Promise<ApiResult<{ sessionId: string }>> {
  try {
    return await rawRequest<{ sessionId: string }>("GET", `/join/${encodeURIComponent(code)}`);
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, code: e.code, message: e.message };
    return { ok: false, code: "INTERNAL" };
  }
}
