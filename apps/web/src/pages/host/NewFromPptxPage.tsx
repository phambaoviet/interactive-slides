import { useMutation } from "@tanstack/react-query";
import { AiError, AiGenerating } from "@/features/ai/AiStatus";
import { DraftPreview } from "@/features/ai/DraftPreview";
import { PptxUpload } from "@/features/import/PptxUpload";
import { errorText } from "@/lib/errors";
import { importPptx } from "@/lib/apiClient";

/** H5 · Nhập .pptx → H6. */
export default function NewFromPptxPage() {
  const m = useMutation({ mutationFn: importPptx });
  if (m.data) return <DraftPreview initial={m.data} onDiscard={m.reset} />;
  return (
    <section className="flex flex-col gap-4">
      <h1 className="m-0 text-2xl font-bold">Nhập .pptx</h1>
      {m.isPending ? (
        <AiGenerating message="Đang đọc tệp .pptx…" />
      ) : (
        <>
          {m.isError && <AiError message={errorText(m.error)} onRetry={() => m.mutate(m.variables)} onEdit={m.reset} />}
          <PptxUpload onFile={(f) => m.mutate(f)} />
        </>
      )}
    </section>
  );
}
