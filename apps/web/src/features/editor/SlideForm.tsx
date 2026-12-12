import { MAX_BULLETS, SlideContentSchema, type Quiz, type SlideContent, type SlideType } from "@slides/shared";
import { useState } from "react";
import { Field, Input, Textarea } from "@/design-system";
import { cn } from "@/lib/utils";

const TEMPLATE_LABEL: Record<SlideType, string> = { TITLE: "Tiêu đề", CONTENT: "Nội dung", QUIZ: "Quiz" };

/** null = hợp lệ; ngược lại là lý do (tiếng Việt) để hiện dấu ⚠. */
export function contentProblem(content: SlideContent): string | null {
  const r = SlideContentSchema.safeParse(content);
  if (r.success) return null;
  const empty = content.type === "QUIZ" ? !content.prompt.trim() : !content.title.trim();
  return empty ? "Chưa có tiêu đề" : "Nội dung chưa hợp lệ (quá dài hoặc quá nhiều ý)";
}

const titleOf = (c: SlideContent) => (c.type === "QUIZ" ? c.prompt : c.title);

function switchTemplate(content: SlideContent, type: SlideType): SlideContent {
  if (content.type === type) return content;
  const title = titleOf(content);
  if (type === "TITLE") return { type, title, subtitle: "" };
  if (type === "CONTENT") return { type, title, bullets: [] };
  return { type, prompt: title, quizId: null };
}

const toRaw = (bullets: string[]) => bullets.map((b) => `- ${b}`).join("\n");
const fromRaw = (raw: string) =>
  raw
    .split("\n")
    .map((l) => l.replace(/^\s*-\s?/, "").trim())
    .filter(Boolean);

type SlideFormProps = {
  content: SlideContent;
  onChange: (content: SlideContent) => void;
  disabled?: boolean;
  /** Quiz đã duyệt để gắn vào slide mẫu Quiz; bỏ trống = ẩn mẫu Quiz (bản nháp). */
  approvedQuizzes?: readonly Quiz[];
  compact?: boolean;
};

/** Biểu mẫu sửa slide theo 3 mẫu. Cha nên truyền `key={slide.id}` để reset ô thô. */
export function SlideForm({ content, onChange, disabled, approvedQuizzes, compact }: SlideFormProps) {
  const [raw, setRaw] = useState(() => (content.type === "CONTENT" ? toRaw(content.bullets) : ""));
  const templates: SlideType[] = approvedQuizzes ? ["TITLE", "CONTENT", "QUIZ"] : ["TITLE", "CONTENT"];

  const change = (next: SlideContent) => {
    if (next.type === "CONTENT" && content.type !== "CONTENT") setRaw(toRaw(next.bullets));
    onChange(next);
  };

  return (
    <fieldset disabled={disabled} className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
      <div role="radiogroup" aria-label="Mẫu slide" className="flex gap-1 rounded-input bg-neutral-soft p-1">
        {templates.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={content.type === t}
            onClick={() => change(switchTemplate(content, t))}
            className={cn(
              "min-h-9 flex-1 rounded-input px-2 text-sm font-medium transition-colors duration-[var(--dur-fade)] disabled:opacity-60",
              content.type === t ? "bg-surface text-ink shadow-card" : "text-ink-muted hover:text-ink",
            )}
          >
            {TEMPLATE_LABEL[t]}
          </button>
        ))}
      </div>

      {content.type === "TITLE" && (
        <>
          <Field label="Tiêu đề" error={content.title.trim() ? undefined : "Nhập tiêu đề"}>
            <Input value={content.title} onChange={(e) => change({ ...content, title: e.target.value })} />
          </Field>
          <Field label="Phụ đề (không bắt buộc)">
            <Input value={content.subtitle ?? ""} onChange={(e) => change({ ...content, subtitle: e.target.value })} />
          </Field>
        </>
      )}

      {content.type === "CONTENT" && (
        <>
          <Field label="Tiêu đề" error={content.title.trim() ? undefined : "Nhập tiêu đề"}>
            <Input value={content.title} onChange={(e) => change({ ...content, title: e.target.value })} />
          </Field>
          <Field
            label="Nội dung"
            hint={`Mỗi dòng bắt đầu bằng "- " là một ý (tối đa ${MAX_BULLETS}).`}
            error={content.bullets.length > MAX_BULLETS ? `Có ${content.bullets.length} ý, chỉ ${MAX_BULLETS} ý đầu được chiếu.` : undefined}
          >
            <Textarea
              rows={compact ? 4 : 7}
              value={raw}
              onChange={(e) => {
                setRaw(e.target.value);
                change({ ...content, bullets: fromRaw(e.target.value) });
              }}
            />
          </Field>
        </>
      )}

      {content.type === "QUIZ" && (
        <>
          <Field label="Lời dẫn trên slide" error={content.prompt.trim() ? undefined : "Nhập lời dẫn"}>
            <Input value={content.prompt} onChange={(e) => change({ ...content, prompt: e.target.value })} />
          </Field>
          <Field
            label="Quiz của slide"
            hint={approvedQuizzes?.length ? "Chỉ quiz đã duyệt mới chọn được." : "Bài chưa có quiz đã duyệt — vào Ngân hàng quiz để duyệt."}
          >
            <select
              className="h-10 w-full rounded-input border border-border bg-surface px-3"
              value={content.quizId ?? ""}
              onChange={(e) => change({ ...content, quizId: e.target.value || null })}
            >
              <option value="">Chưa chọn</option>
              {approvedQuizzes?.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.question}
                </option>
              ))}
            </select>
          </Field>
        </>
      )}
    </fieldset>
  );
}
