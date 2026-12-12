import { Play } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Button, Input } from "@/design-system";
import { SourceBadge } from "@/features/deck/SourceBadge";
import { cn } from "@/lib/utils";
import type { DeckSource } from "@slides/shared";

type DeckHeaderProps = {
  deckId: string;
  title: string;
  source: DeckSource;
  active: "edit" | "quizzes";
  /** Có → ô tên sửa được (H7); không có → chỉ đọc (H8). */
  onTitleChange?: (title: string) => void;
  titleDisabled?: boolean;
  /** Chỉ báo/nút lưu (H7). */
  status?: ReactNode;
  liveSessionId: string | null;
  onPresent: () => void;
};

const TAB = "inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium no-underline";

/** Đầu trang chung cho H7 và H8. */
export function DeckHeader({ deckId, title, source, active, onTitleChange, titleDisabled, status, liveSessionId, onPresent }: DeckHeaderProps) {
  return (
    <header className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        {onTitleChange ? (
          <Input
            aria-label="Tên bài giảng"
            value={title}
            disabled={titleDisabled}
            onChange={(e) => onTitleChange(e.target.value)}
            className="h-11 max-w-md text-lg font-bold"
          />
        ) : (
          <h1 className="m-0 text-xl font-bold">{title}</h1>
        )}
        <SourceBadge source={source} />
        <div className="ml-auto flex items-center gap-3">
          {status}
          {!liveSessionId && (
            <Button onClick={onPresent}>
              <Play aria-hidden /> Trình chiếu
            </Button>
          )}
        </div>
      </div>
      <nav aria-label="Phần của bài giảng" className="flex gap-1 border-b border-border">
        <Link to={`/p/${deckId}/edit`} aria-current={active === "edit" ? "page" : undefined} className={cn(TAB, active === "edit" ? "-mb-px border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink")}>
          Soạn slide
        </Link>
        <Link to={`/p/${deckId}/quizzes`} aria-current={active === "quizzes" ? "page" : undefined} className={cn(TAB, active === "quizzes" ? "-mb-px border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink")}>
          Ngân hàng quiz
        </Link>
      </nav>
    </header>
  );
}
