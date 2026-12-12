import { useMutation } from "@tanstack/react-query";
import { AiError, AiGenerating } from "@/features/ai/AiStatus";
import { DraftPreview } from "@/features/ai/DraftPreview";
import { IdeaForm } from "@/features/ai/IdeaForm";
import { errorText } from "@/lib/errors";
import { generateFromIdea } from "@/lib/apiClient";

/** H3 · Tạo từ ý tưởng → H6. */
export default function NewFromIdeaPage() {
  const m = useMutation({ mutationFn: generateFromIdea });
  if (m.data) return <DraftPreview initial={m.data} onDiscard={m.reset} />;
  return (
    <section className="flex flex-col gap-4">
      <h1 className="m-0 text-2xl font-bold">Tạo từ ý tưởng</h1>
      {m.isPending ? (
        <AiGenerating message={`AI đang soạn ${m.variables.slideCount} slide…`} />
      ) : (
        <>
          {m.isError && <AiError message={errorText(m.error)} onRetry={() => m.mutate(m.variables)} onEdit={m.reset} />}
          <IdeaForm initial={m.variables} onSubmit={(req) => m.mutate(req)} />
        </>
      )}
    </section>
  );
}
