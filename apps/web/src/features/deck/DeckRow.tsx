import type { DeckSummary } from "@slides/shared";
import { ListChecks, Play, Presentation, Radio, Trash2 } from "lucide-react";
import { Link } from "react-router";
import { Button, Card, StatusPill } from "@/design-system";
import { SourceBadge } from "./SourceBadge";

type DeckRowProps = { deck: DeckSummary; onPresent: (deckId: string) => void; onDelete: (deck: DeckSummary) => void };

/** Một bài giảng trong Dashboard (H2). */
export function DeckRow({ deck, onPresent, onDelete }: DeckRowProps) {
  const live = deck.liveSessionId;
  return (
    <Card className="flex flex-wrap items-center gap-4 p-4">
      <Presentation aria-hidden className="size-6 text-primary" />
      <div className="flex min-w-60 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{deck.title}</span>
          {live && <StatusPill status="LIVE" />}
          <SourceBadge source={deck.source} />
        </div>
        <span className="text-sm text-ink-muted">
          {deck.slideCount} slide · {deck.approvedQuizCount} quiz đã duyệt
          {deck.draftQuizCount > 0 && ` · ${deck.draftQuizCount} quiz chờ duyệt`}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link to={`/p/${deck.id}/edit`} className="no-underline">
            Soạn
          </Link>
        </Button>
        <Button asChild>
          <Link to={`/p/${deck.id}/quizzes`} className="no-underline">
            <ListChecks aria-hidden /> Quiz
          </Link>
        </Button>
        {live ? (
          <Button variant="primary" asChild>
            <Link to={`/s/${live}/host`} className="no-underline">
              <Radio aria-hidden /> Quay lại phiên
            </Link>
          </Button>
        ) : (
          <Button variant="primary" onClick={() => onPresent(deck.id)} disabled={deck.slideCount === 0}>
            <Play aria-hidden /> Trình chiếu
          </Button>
        )}
        <Button
          variant="ghost"
          className="px-3 text-danger hover:bg-danger-soft"
          disabled={!!live}
          onClick={() => onDelete(deck)}
          aria-label={`Xóa bài giảng ${deck.title}`}
          title={live ? "Không xóa được khi đang trình chiếu" : "Xóa bài giảng"}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
    </Card>
  );
}
