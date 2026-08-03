import { AlertTriangle, Loader2, X } from "lucide-react";
import { useEffect } from "react";

export type ConfirmTone = "publish" | "danger" | "neutral";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "neutral",
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;
  const btn =
    tone === "danger"
      ? "bg-destructive text-destructive-foreground hover:opacity-90"
      : tone === "publish"
        ? "bg-primary text-primary-foreground hover:opacity-90"
        : "bg-foreground text-background hover:opacity-90";
  return (
    <div
      className="fixed inset-0 z-[120] grid place-items-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-border/60 bg-card shadow-2xl">
        <div className="flex items-start gap-3 p-6">
          <span
            className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-full ${tone === "danger" ? "bg-destructive/15 text-destructive" : "bg-primary/15 text-primary"}`}
          >
            <AlertTriangle className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 id="confirm-title" className="font-serif text-xl">
              {title}
            </h3>
            <div className="mt-1 text-sm text-muted-foreground">{message}</div>
          </div>
          <button
            onClick={onCancel}
            className="grid size-8 place-items-center rounded-full hover:bg-muted"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex justify-end gap-2 border-t border-border/60 bg-muted/30 px-6 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-60 ${btn}`}
          >
            {loading && <Loader2 className="size-4 animate-spin" />} {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
