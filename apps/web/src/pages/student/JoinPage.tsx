import { JOIN_CODE_LENGTH, normalizeJoinCode } from "@slides/shared";
import { Presentation } from "lucide-react";
import { useId, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/design-system";
import { messageFor } from "@/lib/errors";
import { lookupJoinCode } from "@/lib/apiClient";
import { cn } from "@/lib/utils";

/** S1 · Vào lớp: mã 6 ký tự kiểu OTP, tự viết hoa, tự bỏ 0/O/1/I. Không cần tên hay tài khoản. */
export default function JoinPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [focused, setFocused] = useState(false);
  const [dropped, setDropped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  const complete = code.length === JOIN_CODE_LENGTH;

  const onChange = (raw: string) => {
    const next = normalizeJoinCode(raw);
    // Báo nhẹ khi có ký tự bị loại (ví dụ gõ số 0 hay chữ O).
    setDropped(raw.replace(/\s/g, "").length > next.length && next.length < JOIN_CODE_LENGTH);
    setCode(next);
    setError(null);
  };

  const submit = async () => {
    if (!complete || loading) return;
    setLoading(true);
    const result = await lookupJoinCode(code);
    setLoading(false);
    if (result.ok) navigate(`/s/${result.data.sessionId}/live`);
    else setError(messageFor(result.code));
  };

  return (
    <div className="flex flex-1 flex-col justify-center gap-8 px-4 py-10">
      <div className="flex flex-col items-center gap-2 text-center">
        <Presentation aria-hidden className="size-10 text-primary" />
        <h1 className="m-0 text-2xl font-bold">Vào lớp</h1>
        <p className="m-0 text-ink-muted">Nhập mã 6 ký tự trên màn chiếu. Không cần nhập tên.</p>
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Mã vào lớp (6 ký tự)
        </label>
        <div className="relative">
          <div aria-hidden className="grid grid-cols-6 gap-2">
            {Array.from({ length: JOIN_CODE_LENGTH }, (_, i) => {
              const char = code[i];
              const active = focused && (i === code.length || (complete && i === JOIN_CODE_LENGTH - 1));
              return (
                <div
                  key={i}
                  className={cn(
                    "flex h-14 items-center justify-center rounded-input border-2 bg-surface font-mono text-2xl font-bold",
                    error ? "border-danger" : active ? "border-primary" : char ? "border-ink/40" : "border-border",
                  )}
                >
                  {char ?? ""}
                </div>
              );
            })}
          </div>
          <input
            id={inputId}
            value={code}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoFocus
            autoComplete="one-time-code"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="go"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${hintId} ${errorId}`}
            className="absolute inset-0 size-full cursor-text bg-transparent text-base text-transparent caret-transparent opacity-0"
          />
        </div>

        <p id={hintId} className={cn("m-0 text-sm", dropped ? "font-medium text-pending-ink" : "text-ink-muted")}>
          Mã không dùng các ký tự dễ nhầm 0, O, 1, I.
        </p>
        <p id={errorId} role="alert" className="m-0 min-h-5 text-sm font-medium text-danger">
          {error}
        </p>

        <Button type="submit" variant="primary" size="lg" fullWidth disabled={!complete} loading={loading}>
          Vào lớp
        </Button>
      </form>
    </div>
  );
}
