import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, Loader2, ExternalLink, Search, FileDown } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/admin/security-audit")({
  component: SecurityAudit,
  head: () => ({
    meta: [
      { title: "Security Audit · VeggieDoor Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

// Actions we treat as security-relevant. Any admin action starting with one
// of these prefixes shows up in the audit list. Extend as new sensitive
// surfaces are added — new prefixes automatically appear here without a code
// change to the audit view itself.
const SECURITY_PREFIXES = [
  "security.", // reserved for scanner/finding lifecycle
  "policy.", // RLS policy edits recorded from the app
  "rls.", // legacy alias
  "role.", // role grant/revoke via /admin/roles
  "roles.",
  "user_roles.",
  "auth.", // auth-config toggles
  "grant.", // GRANT/REVOKE recorded from the app
  "function.", // SECURITY DEFINER function edits
  "secret.", // secret rotations, add/remove
  "webhook.", // signing-secret changes
  "credential.", // payment credentials
  "site_content.", // CMS content edits
] as const;

type AuditRow = {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  route: string | null;
  created_at: string;
};

function entityLink(
  entity: string | null,
  entity_id: string | null,
): { href: string; label: string } | null {
  if (!entity) return null;
  const kind = entity.toLowerCase();
  if (kind === "user_roles" || kind === "role" || kind === "roles") {
    return { href: "/admin/roles", label: "Roles & Access" };
  }
  if (kind === "products" || kind === "product") {
    return {
      href: entity_id ? `/admin/products?id=${encodeURIComponent(entity_id)}` : "/admin/products",
      label: "Products",
    };
  }
  if (kind === "categories") return { href: "/admin/categories", label: "Categories" };
  if (kind === "site_settings" || kind === "settings")
    return { href: "/admin/settings", label: "Settings" };
  if (kind === "policy" || kind === "rls" || kind.startsWith("public.")) {
    // Deep link to sync/diagnostics so admins can inspect current DB state.
    return { href: "/admin/diagnostics", label: `Diagnostics · ${entity}` };
  }
  if (kind === "site_content" || kind === "content") {
    return { href: "/admin/security-content", label: "Security Content" };
  }
  return null;
}

function SecurityAudit() {
  const [needle, setNeedle] = useState("");

  const q = useQuery({
    queryKey: ["admin-security-audit"],
    queryFn: async () => {
      // OR filter across all security prefixes. `like.` gets an ILIKE-style
      // prefix match; the wildcard is added per-prefix.
      const orExpr = SECURITY_PREFIXES.map((p) => `action.like.${p}*`).join(",");
      const { data, error } = await supabase
        .from("admin_activity_log" as never)
        .select("id, actor_id, actor_email, action, entity, entity_id, metadata, route, created_at")
        .or(orExpr)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as AuditRow[];
    },
  });

  const filtered = useMemo(() => {
    const t = needle.trim().toLowerCase();
    if (!t) return q.data ?? [];
    return (q.data ?? []).filter((r) => {
      const hay =
        `${r.action} ${r.entity ?? ""} ${r.entity_id ?? ""} ${r.actor_email ?? ""} ${JSON.stringify(r.metadata ?? {})}`.toLowerCase();
      return hay.includes(t);
    });
  }, [q.data, needle]);

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <ShieldCheck className="h-6 w-6 text-emerald-600" aria-hidden />
            Security Audit
          </h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
            Chronological log of security-relevant admin actions — RLS/policy edits, role grants,
            auth settings, and function/secret changes. Rows come from
            <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">admin_activity_log</code>
            with an <code className="rounded bg-muted px-1 py-0.5 text-xs">action</code> prefix in
            <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">
              {SECURITY_PREFIXES.join(", ")}
            </code>
            .
          </p>
        </div>
        <button
          onClick={() => {
            const headers = ["When", "Actor", "Action", "Target", "IP", "User Agent"];
            const rows = filtered.map(r => [
              new Date(r.created_at).toISOString(),
              r.actor_email ?? "system",
              r.action,
              r.entity ?? "—",
              (r.metadata as any)?.ip ?? "—",
              (r.metadata as any)?.userAgent ?? "—"
            ]);
            const csv = [headers, ...rows].map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
            const blob = new Blob([csv], { type: "text/csv" });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `security-audit-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
          }}
          className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <FileDown className="h-4 w-4" />
          Export CSV
        </button>
      </header>


      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
          aria-hidden
        />
        <input
          type="search"
          value={needle}
          onChange={(e) => setNeedle(e.target.value)}
          placeholder="Filter by action, entity, actor, metadata…"
          className="w-full rounded-md border bg-background pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      {q.isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading audit trail…
        </div>
      ) : q.isError ? (
        <p className="text-sm text-destructive">Failed to load audit trail.</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-sm text-muted-foreground">
            No security-related audit entries yet. Actions logged from admin surfaces (role grants,
            policy edits, secret rotations) will appear here.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Actor</th>
                <th className="px-3 py-2 font-medium">Action</th>
                <th className="px-3 py-2 font-medium">Target</th>
                <th className="px-3 py-2 font-medium">Link</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const link = entityLink(r.entity, r.entity_id);
                const when = new Date(r.created_at);
                return (
                  <tr key={r.id} className={`border-t align-top hover:bg-muted/30 transition-colors ${r.metadata?.is_security_alert ? 'bg-destructive/5' : ''}`}>
                    <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                      <div className="flex items-center gap-2">
                        {Boolean(r.metadata?.is_security_alert) && (
                          <div className="size-2 rounded-full bg-destructive animate-pulse" title="Security Alert" />
                        )}
                        <div title={when.toISOString()}>
                          {formatDistanceToNow(when, { addSuffix: true })}
                        </div>
                      </div>
                      <div className="text-xs opacity-70">{when.toLocaleString()}</div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium">{r.actor_email ?? "system"}</div>
                      {r.actor_id && (
                        <div className="text-xs text-muted-foreground font-mono">
                          {r.actor_id.slice(0, 8)}…
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{r.action}</code>
                      {r.metadata && Object.keys(r.metadata).length > 0 && (
                        <details className="mt-1 text-xs">
                          <summary className="cursor-pointer text-muted-foreground">
                            metadata
                          </summary>
                          <pre className="mt-1 max-w-md whitespace-pre-wrap break-words rounded bg-muted p-2 text-[11px]">
                            {JSON.stringify(r.metadata, null, 2)}
                          </pre>
                        </details>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {r.entity ? (
                        <div>
                          <div className="font-medium">{r.entity}</div>
                          {r.entity_id && (
                            <div className="text-xs text-muted-foreground font-mono">
                              {r.entity_id}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {link ? (
                        <a
                          href={link.href}
                          className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                        >
                          {link.label} <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Note: schema-level RLS/policy changes shipped via database migrations are recorded in the
        migration history — this view lists application-triggered security actions. Wrap any new
        sensitive admin surface with{" "}
        <code className="rounded bg-muted px-1 py-0.5">logAdminAction("security.…", …)</code> to
        have it appear here.
      </p>
    </div>
  );
}
