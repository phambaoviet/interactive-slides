import { DraftDeckSchema, MAX_BULLETS } from "@slides/shared";
import type { DraftDeck, DraftSlide } from "@slides/shared";
import { OfficeParser } from "officeparser";
import type { OfficeContentNode } from "officeparser";
import { ApiException } from "../errors.js";

const MAX_IMPORTED_SLIDES = 60;
const clamp = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);
const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Gom các dòng chữ "lá" (đoạn văn, mục danh sách, ô bảng) theo thứ tự xuất hiện. */
function collectLines(node: OfficeContentNode, out: string[]): void {
  if (node.type === "paragraph" || node.type === "heading") {
    const t = clean(node.text);
    if (t) out.push(t);
    return;
  }
  if (node.type === "image" || node.type === "chart" || node.type === "drawing") return;
  for (const child of node.children ?? []) collectLines(child, out);
}

function notesOf(node: OfficeContentNode): string {
  const lines: string[] = [];
  for (const n of node.notes ?? []) collectLines(n, lines);
  if (lines.length === 0) for (const n of node.notes ?? []) if (clean(n.text)) lines.push(clean(n.text));
  return clamp(lines.join("\n"), 5000);
}

/**
 * Trích tiêu đề + văn bản từ .pptx thành bản nháp (không giữ hiệu ứng/bố cục).
 * Lỗi đọc tệp → PPTX_INVALID. Slide đầu ít chữ → TITLE; còn lại → CONTENT.
 */
export async function parsePptx(buffer: Buffer, fileName: string): Promise<DraftDeck> {
  let slideNodes: OfficeContentNode[];
  try {
    const ast = await OfficeParser.parseOffice(buffer, {
      fileType: "pptx",
      ignoreComments: true,
      ignoreHeadersAndFooters: true,
      ignoreSlideMasters: true,
      extractAttachments: false,
      ocr: false,
      allowRemoteAssets: false,
      decompressionLimits: { maxUncompressedBytes: 200 * 1024 * 1024, maxZipEntries: 3000 },
    });
    slideNodes = ast.content.filter((n) => n.type === "slide");
  } catch {
    throw new ApiException("PPTX_INVALID");
  }

  const slides: DraftSlide[] = [];
  for (const node of slideNodes.slice(0, MAX_IMPORTED_SLIDES)) {
    const heading = node.children?.find((c) => c.type === "heading");
    const lines: string[] = [];
    for (const child of node.children ?? []) if (child !== heading) collectLines(child, lines);
    let title = clean(heading?.text);
    if (!title) title = lines.shift() ?? "";
    if (!title && lines.length === 0) continue; // slide trống
    title = clamp(title || "Slide", 200);
    const notes = notesOf(node);

    if (slides.length === 0 && lines.length <= 2) {
      const subtitle = clamp(lines.join(" — "), 300);
      slides.push({ content: { type: "TITLE", title, ...(subtitle ? { subtitle } : {}) }, notes });
    } else {
      slides.push({
        content: { type: "CONTENT", title, bullets: lines.slice(0, MAX_BULLETS).map((l) => clamp(l, 300)) },
        notes,
      });
    }
  }
  if (slides.length === 0) throw new ApiException("PPTX_INVALID", "Tệp không có nội dung văn bản");

  const first = slides[0]?.content;
  const baseName = fileName.replace(/\.pptx$/i, "").trim();
  const deckTitle = clamp((first && "title" in first ? first.title : baseName) || baseName || "Bài giảng", 200);
  const parsed = DraftDeckSchema.safeParse({ title: deckTitle, source: "PPTX", slides });
  if (!parsed.success) throw new ApiException("PPTX_INVALID");
  return parsed.data;
}
