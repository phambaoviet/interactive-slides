import { normalizeJoinCode } from "@slides/shared";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button, Spinner } from "@/design-system";
import { messageFor } from "@/lib/errors";
import { lookupJoinCode } from "@/lib/apiClient";

/** /j/:code — vào từ QR, bỏ qua màn nhập mã. */
export default function JoinByCodePage() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const normalized = normalizeJoinCode(code);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    void lookupJoinCode(normalized).then((result) => {
      if (cancelled) return;
      if (result.ok) navigate(`/s/${result.data.sessionId}/live`, { replace: true });
      else setError(messageFor(result.code));
    });
    return () => {
      cancelled = true;
    };
  }, [normalized, navigate]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      {error ? (
        <>
          <p role="alert" className="m-0 font-medium text-danger">
            {error}
          </p>
          <Button variant="primary" size="lg" asChild>
            <Link to="/join" className="no-underline">
              Nhập mã khác
            </Link>
          </Button>
        </>
      ) : (
        <>
          <Spinner className="size-6 text-primary" />
          <p className="m-0 text-ink-muted">
            Đang vào lớp <span className="font-mono font-bold text-ink">{normalized}</span>…
          </p>
        </>
      )}
    </div>
  );
}
