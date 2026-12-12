import { useMutation } from "@tanstack/react-query";
import { AiError, AiGenerating } from "@/features/ai/AiStatus";
import { DraftPreview } from "@/features/ai/DraftPreview";
import { PasteForm } from "@/features/ai/PasteForm";
import { errorText } from "@/lib/errors";
import { generateFromPaste } from "@/lib/apiClient";

/** H4 · Dán nội dung → H6. */
export default function NewFromPastePage() {
  const m = useMutation({ mutationFn: generateFromPaste });
  if (m.data) return <DraftPreview initial={m.data} onDiscard={m.reset} />;
  return (
    <section className="flex flex-col gap-4">
      <h1 className="m-0 text-2xl font-bold">Dán nội dung</h1>
      {m.isPending ? (
        <AiGenerating message="AI đang chia nội dung thành slide…" />
      ) : (
        <>
          {m.isError && <AiError message={errorText(m.error)} onRetry={() => m.mutate(m.variables)} onEdit={m.reset} />}
          <PasteForm initial={m.variables} onSubmit={(t) => m.mutate(t)} />
        </>
      )}
    </section>
  );
}
