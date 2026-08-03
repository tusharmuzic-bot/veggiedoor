import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, ShieldCheck, ShieldAlert, RefreshCw, Play, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { playSfx } from "@/lib/sfx";
import { MapsDiagnostics } from "@/components/admin/MapsDiagnostics";

export const Route = createFileRoute("/admin/diagnostics")({
  component: Diagnostics,
  head: () => ({
    meta: [{ title: "Diagnostics · Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

const BUCKETS = ["cms-media", "product-images"] as const;

type Check = {
  bucket: string;
  exists: boolean | null;
  isPublic: boolean | null;
  listOk: boolean | null;
  publicUrlOk: boolean | null;
  signedUrlOk: boolean | null;
  sampledPath: string | null;
  publicStatus: number | null;
  signedStatus: number | null;
  reason: string | null;
};

async function fetchStatus(url: string): Promise<number | null> {
  try {
    const r = await fetch(url, { method: "GET", cache: "no-store" });
    return r.status;
  } catch {
    return null;
  }
}

async function runCheck(bucket: string): Promise<Check> {
  const c: Check = {
    bucket,
    exists: null,
    isPublic: null,
    listOk: null,
    publicUrlOk: null,
    signedUrlOk: null,
    sampledPath: null,
    publicStatus: null,
    signedStatus: null,
    reason: null,
  };
  const { data: buckets, error: bErr } = await supabase.storage.listBuckets();
  if (bErr) {
    c.reason = `listBuckets failed: ${bErr.message}`;
    return c;
  }
  const meta = buckets?.find((b) => b.name === bucket);
  c.exists = !!meta;
  c.isPublic = meta?.public ?? null;
  if (!meta) {
    c.reason = `Bucket "${bucket}" does not exist.`;
    return c;
  }

  const { data: list, error: lErr } = await supabase.storage
    .from(bucket)
    .list("", { limit: 1, sortBy: { column: "created_at", order: "desc" } });
  if (lErr) {
    c.listOk = false;
    c.reason = `list() denied: ${lErr.message}`;
    return c;
  }
  c.listOk = true;

  // Recurse one level if root is a folder.
  const sample = list?.find((x) => x.name && !x.name.endsWith("/") && x.metadata);
  if (!sample && list?.[0]) {
    const first = list[0];
    const { data: sub } = await supabase.storage.from(bucket).list(first.name, { limit: 1 });
    if (sub?.[0]) c.sampledPath = `${first.name}/${sub[0].name}`;
  } else if (sample) {
    c.sampledPath = sample.name;
  }
  if (!c.sampledPath) {
    c.reason = "Bucket is empty — upload a file to test URLs.";
    return c;
  }

  const publicUrl = supabase.storage.from(bucket).getPublicUrl(c.sampledPath).data.publicUrl;
  c.publicStatus = await fetchStatus(publicUrl);
  c.publicUrlOk = c.publicStatus !== null && c.publicStatus >= 200 && c.publicStatus < 300;

  const { data: signed, error: sErr } = await supabase.storage
    .from(bucket)
    .createSignedUrl(c.sampledPath, 60);
  if (sErr || !signed) {
    c.signedUrlOk = false;
    c.reason = `Sign failed: ${sErr?.message ?? "unknown"}`;
  } else {
    c.signedStatus = await fetchStatus(signed.signedUrl);
    c.signedUrlOk = c.signedStatus !== null && c.signedStatus >= 200 && c.signedStatus < 300;
  }

  if (!c.publicUrlOk && !c.isPublic) {
    c.reason = `Bucket is private (public=${c.isPublic}). Public URL returned ${c.publicStatus ?? "no response"}. Signed URLs ${c.signedUrlOk ? "work — SmartImage will fall back automatically" : "also failed"}.`;
  } else if (!c.publicUrlOk) {
    c.reason = `Bucket is public but URL returned ${c.publicStatus}. Check workspace CDN or object path.`;
  } else {
    c.reason = "OK";
  }
  return c;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/40 py-1.5 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono text-xs">{value}</span>
    </div>
  );
}

function Pill({ ok, label }: { ok: boolean | null; label: string }) {
  const cls =
    ok === null
      ? "bg-muted text-muted-foreground"
      : ok
        ? "bg-primary/10 text-primary"
        : "bg-destructive/10 text-destructive";
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${cls}`}
    >
      {label}: {ok === null ? "—" : ok ? "OK" : "FAIL"}
    </span>
  );
}

function Diagnostics() {
  const [results, setResults] = useState<Record<string, Check | "running">>({});
  const runAll = async () => {
    playSfx("click");
    const next: Record<string, Check | "running"> = {};
    BUCKETS.forEach((b) => {
      next[b] = "running";
    });
    setResults({ ...next });
    await Promise.all(
      BUCKETS.map(async (b) => {
        const c = await runCheck(b);
        setResults((prev) => ({ ...prev, [b]: c }));
      }),
    );
    playSfx("success");
  };

  const anyRun = Object.values(results).length > 0;
  const completed = Object.values(results).filter((r): r is Check => r !== "running" && !!r);

  const download = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportJson = () => {
    if (completed.length === 0) return toast.error("Run checks first");
    const payload = { generated_at: new Date().toISOString(), results: completed };
    download(
      new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
      `bucket-diagnostics-${Date.now()}.json`,
    );
    playSfx("success");
  };
  const exportCsv = () => {
    if (completed.length === 0) return toast.error("Run checks first");
    const headers = [
      "bucket",
      "exists",
      "isPublic",
      "listOk",
      "sampledPath",
      "publicStatus",
      "publicUrlOk",
      "signedStatus",
      "signedUrlOk",
      "reason",
    ] as const;
    const rows = completed.map((r) =>
      headers
        .map((h) => {
          const v = r[h as keyof Check];
          const s = v === null || v === undefined ? "" : String(v);
          return `"${s.replace(/"/g, '""')}"`;
        })
        .join(","),
    );
    const csv = [headers.join(","), ...rows].join("\n");
    download(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `bucket-diagnostics-${Date.now()}.csv`,
    );
    playSfx("success");
  };

  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl">Media diagnostics</h2>
          <p className="text-xs text-muted-foreground">
            Checks each media bucket's accessibility and explains why images may be broken.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            disabled={completed.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-40"
          >
            <Download className="size-3.5" /> CSV
          </button>
          <button
            onClick={exportJson}
            disabled={completed.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-40"
          >
            <Download className="size-3.5" /> JSON
          </button>
          <button
            onClick={runAll}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            {anyRun ? <RefreshCw className="size-4" /> : <Play className="size-4" />}{" "}
            {anyRun ? "Re-run checks" : "Run checks"}
          </button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {BUCKETS.map((b) => {
          const r = results[b];
          return (
            <div key={b} className="rounded-3xl border border-border/60 bg-card p-5">
              <div className="mb-3 flex items-center gap-2">
                {r === "running" ? (
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                ) : r && r.publicUrlOk === true ? (
                  <ShieldCheck className="size-4 text-primary" />
                ) : r ? (
                  <ShieldAlert className="size-4 text-destructive" />
                ) : (
                  <ShieldAlert className="size-4 text-muted-foreground" />
                )}
                <h3 className="font-semibold">{b}</h3>
                {r && r !== "running" && (
                  <div className="ml-auto flex flex-wrap gap-1">
                    <Pill ok={r.publicUrlOk} label="public" />
                    <Pill ok={r.signedUrlOk} label="signed" />
                  </div>
                )}
              </div>
              {!r && <p className="text-sm text-muted-foreground">Not run yet.</p>}
              {r === "running" && <p className="text-sm text-muted-foreground">Running checks…</p>}
              {r && r !== "running" && (
                <>
                  <Row label="Exists" value={r.exists === null ? "—" : r.exists ? "yes" : "no"} />
                  <Row
                    label="Public bucket"
                    value={r.isPublic === null ? "—" : r.isPublic ? "yes" : "no"}
                  />
                  <Row
                    label="list() allowed"
                    value={r.listOk === null ? "—" : r.listOk ? "yes" : "no"}
                  />
                  <Row label="Sampled object" value={r.sampledPath ?? "—"} />
                  <Row label="Public URL status" value={r.publicStatus ?? "—"} />
                  <Row label="Signed URL status" value={r.signedStatus ?? "—"} />
                  <p
                    className={`mt-3 rounded-xl px-3 py-2 text-xs ${r.publicUrlOk ? "bg-primary/10 text-primary" : r.signedUrlOk ? "bg-amber-500/10 text-amber-700" : "bg-destructive/10 text-destructive"}`}
                  >
                    {r.reason}
                  </p>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-6 rounded-3xl border border-dashed border-border bg-muted/30 p-5 text-xs text-muted-foreground">
        <p className="mb-1 font-semibold text-foreground">How to fix broken images</p>
        <ul className="list-inside list-disc space-y-1">
          <li>
            If <b>public</b> fails but <b>signed</b> works: the bucket is private and the workspace
            blocks flipping it public. Renderers using <code>SmartImage</code> already fall back to
            signed URLs automatically.
          </li>
          <li>
            If both fail: check the sampled object exists and RLS policies allow read for the
            current role.
          </li>
          <li>
            If list() is denied: RLS on <code>storage.objects</code> is blocking reads — grant
            SELECT to the admin role.
          </li>
        </ul>
      </div>
      <div className="mt-8">
        <MapsDiagnostics />
      </div>
    </section>
  );
}
