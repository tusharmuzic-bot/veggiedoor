import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Save, Loader2, ShieldCheck, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { logAdminAction } from "@/lib/admin-audit";

export const Route = createFileRoute("/admin/security-content")({
  component: SecurityContentEditor,
});

const DEFAULT_CONTENT = {
  title: "Session Security",
  what_is_it: "Session security controls how user authentication tokens are stored, transmitted, and expired — ensuring only legitimate users maintain active sessions in your application.",
  why_it_matters: "Poorly managed sessions allow session hijacking, XSS theft of tokens, and indefinitely valid sessions that attackers can reuse after a breach.",
  common_mistake: "Storing session tokens in localStorage — JavaScript can access it, making it vulnerable to XSS attacks that steal every user's session.",
  best_practices: [
    "Use HttpOnly + Secure cookie flags",
    "Set session expiry (e.g., 1 hour idle)",
    "Rotate tokens after login & privilege change",
    "Invalidate all sessions on password change"
  ],
  quick_example: "Set cookie: session=abc123; HttpOnly; Secure; SameSite=Strict; Max-Age=3600. This blocks JavaScript access and CSRF attacks simultaneously."
};

function SecurityContentEditor() {
  const qc = useQueryClient();
  const [form, setForm] = useState(DEFAULT_CONTENT);

  const q = useQuery({
    queryKey: ["admin-security-content"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_content" as never)
        .select("value")
        .eq("key", "security_docs_session")
        .maybeSingle();
      
      if (error) throw error;
      return (data?.value as typeof DEFAULT_CONTENT) || DEFAULT_CONTENT;
    }
  });

  useEffect(() => {
    if (q.data) setForm(q.data);
  }, [q.data]);

  const save = useMutation({
    mutationFn: async (val: typeof DEFAULT_CONTENT) => {
      const { error } = await supabase
        .from("site_content" as never)
        .upsert({ 
          key: "security_docs_session", 
          value: val as any,
          updated_at: new Date().toISOString()
        } as never);
      if (error) throw error;
      
      void logAdminAction("site_content.update", "site_content", "security_docs_session", { 
        before: q.data, 
        after: val 
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-security-content"] });
      qc.invalidateQueries({ queryKey: ["site-bundle"] });
      toast.success("Security content updated");
    },
    onError: (e: Error) => toast.error(e.message)
  });

  if (q.isLoading) return <div className="p-8 text-center"><Loader2 className="animate-spin mx-auto" /></div>;

  return (
    <div className="max-w-4xl space-y-6">
      <header>
        <h1 className="text-2xl font-serif">Security Content Editor</h1>
        <p className="text-sm text-muted-foreground">Manage educational security documentation content.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border bg-card p-6">
          <h2 className="font-semibold">Edit Content</h2>
          
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase text-muted-foreground">Section Title</label>
            <input 
              value={form.title}
              onChange={e => setForm({...form, title: e.target.value})}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase text-muted-foreground">What is it?</label>
            <textarea 
              value={form.what_is_it}
              onChange={e => setForm({...form, what_is_it: e.target.value})}
              rows={3}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase text-muted-foreground">Why it matters</label>
            <textarea 
              value={form.why_it_matters}
              onChange={e => setForm({...form, why_it_matters: e.target.value})}
              rows={3}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase text-muted-foreground">Common Mistake</label>
            <textarea 
              value={form.common_mistake}
              onChange={e => setForm({...form, common_mistake: e.target.value})}
              rows={3}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase text-muted-foreground">Best Practices (one per line)</label>
            <textarea 
              value={form.best_practices.join("\n")}
              onChange={e => setForm({...form, best_practices: e.target.value.split("\n")})}
              rows={4}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase text-muted-foreground">Quick Example</label>
            <input 
              value={form.quick_example}
              onChange={e => setForm({...form, quick_example: e.target.value})}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm font-mono"
            />
          </div>

          <button
            onClick={() => save.mutate(form)}
            disabled={save.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground"
          >
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save Changes
          </button>
        </div>

        <div className="space-y-4">
          <h2 className="font-semibold">Live Preview</h2>
          <div className="rounded-2xl border bg-card p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <ShieldCheck className="size-6" />
              </div>
              <div>
                <h3 className="text-xl font-serif">{form.title}</h3>
                <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold">Educational Resource</p>
              </div>
            </div>

            <div className="space-y-6 text-sm">
              <section>
                <h4 className="font-bold text-primary mb-1 uppercase text-[10px] tracking-wider">What is it?</h4>
                <p className="text-muted-foreground leading-relaxed">{form.what_is_it}</p>
              </section>

              <section>
                <h4 className="font-bold text-primary mb-1 uppercase text-[10px] tracking-wider">Why it matters</h4>
                <p className="text-muted-foreground leading-relaxed">{form.why_it_matters}</p>
              </section>

              <div className="bg-destructive/5 border border-destructive/10 rounded-xl p-4 flex gap-3">
                <AlertCircle className="size-5 text-destructive shrink-0" />
                <div>
                  <h4 className="font-bold text-destructive mb-1 uppercase text-[10px] tracking-wider">Common Mistake</h4>
                  <p className="text-destructive/80 leading-relaxed">{form.common_mistake}</p>
                </div>
              </div>

              <section>
                <h4 className="font-bold text-primary mb-2 uppercase text-[10px] tracking-wider">Best Practices</h4>
                <ul className="space-y-2">
                  {form.best_practices.map((p, i) => (
                    <li key={i} className="flex items-center gap-2 text-muted-foreground">
                      <div className="size-1.5 rounded-full bg-primary" />
                      {p}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="bg-muted/50 rounded-xl p-4 border border-border/50">
                <h4 className="font-bold text-muted-foreground mb-2 uppercase text-[10px] tracking-wider">Quick Example</h4>
                <code className="text-xs font-mono break-all text-foreground bg-background p-2 block rounded border">
                  {form.quick_example}
                </code>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
