import type { SlideContent } from "@slides/shared";

/** Tiêu đề ngắn của slide cho dàn ý, chip "Căn cứ: Slide N"… */
export function slideTitle(content: SlideContent): string {
  return content.type === "QUIZ" ? content.prompt : content.title;
}
