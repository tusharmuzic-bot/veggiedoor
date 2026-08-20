import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Loader2, Mail, ArrowRight } from "lucide-react";
import { verifySubscription } from "@/lib/newsletter.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/newsletter/verify")({
  component: NewsletterVerify,
});

function NewsletterVerify() {
  const { token, email } = Route.useSearch() as { token: string; email: string };
  const verifyFn = useServerFn(verifySubscription);
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  const verify = useMutation({
    mutationFn: () => verifyFn({ data: { token, email } }),
    onSuccess: (res) => {
      setStatus("success");
      setMessage(res.message);
    },
    onError: (err: any) => {
      setStatus("error");
      setMessage(err.message || "Failed to verify subscription.");
    },
  });

  useEffect(() => {
    if (token && email) {
      verify.mutate();
    } else {
      setStatus("error");
      setMessage("Invalid verification link.");
    }
  }, [token, email]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-md rounded-3xl border border-border/60 bg-card p-8 shadow-xl">
        {status === "loading" && (
          <div className="space-y-4">
            <Loader2 className="mx-auto size-12 animate-spin text-primary" />
            <h1 className="font-serif text-2xl">Verifying your email...</h1>
            <p className="text-muted-foreground">Just a moment while we confirm your subscription.</p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-6">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-500">
              <CheckCircle2 className="size-10" />
            </div>
            <div className="space-y-2">
              <h1 className="font-serif text-2xl">You're all set!</h1>
              <p className="text-muted-foreground">{message}</p>
            </div>
            <a
              href="/"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground transition-all hover:scale-[1.02] active:scale-95"
            >
              Back to Storefront <ArrowRight className="size-4" />
            </a>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-6">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-rose-50 text-rose-500">
              <XCircle className="size-10" />
            </div>
            <div className="space-y-2">
              <h1 className="font-serif text-2xl">Verification Failed</h1>
              <p className="text-muted-foreground">{message}</p>
            </div>
            <div className="flex flex-col gap-3">
              <a
                href="/"
                className="rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground hover:opacity-90"
              >
                Try Subscribing Again
              </a>
              <a href="/support" className="text-sm font-semibold text-muted-foreground hover:text-foreground">
                Contact Support
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
