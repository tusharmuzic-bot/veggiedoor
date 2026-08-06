import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Save, Loader2, ShieldCheck, AlertCircle, Globe, Send, History, Eye, Download, Upload, Clock, CheckCircle2, XCircle, Smartphone, Monitor, Copy, Check, FileText } from "lucide-react";
import { toast } from "sonner";
import { logAdminAction } from "@/lib/admin-audit";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { DiffViewer, type DiffRow } from "@/components/admin/DiffViewer";


export const Route = createFileRoute("/admin/security-content")({
  component: SecurityContentEditor,
});

type ContentBlock = {
  title: string;
  what_is_it: string;
  why_it_matters: string;
  common_mistake: string;
  best_practices: string[];
  quick_example: string;
  approved_by?: string;
  approved_at?: string;
};

type LocalizedContent = Record<string, ContentBlock>;

const DEFAULT_BLOCK: ContentBlock = {
  title: "Performance & Responsive Layouts",
  what_is_it: "Synchronize notification read states instantly. When a user reloads, the notification bar must accurately reflect unread alerts, ensuring already read messages are marked appropriately across sessions. Implement an automated test suite that opens every modal/drawer and verifies all text inputs keep focus while typing without being restored to close buttons. Implement the automatic emailing of the invoice PDF to the customer after every successful order, including the email body with order summary and buttons. Create an admin UI to edit the invoice email body template with order summary, buttons, and branding content. Add a live preview that renders the invoice email template using a sample order so I can verify layout, buttons, and branding. Implement a live preview of the generated PDF invoice attachment for the selected sample order so I can verify typography, spacing, and branding before saving. Add bilingual support by letting me edit separate English and Hindi invoice email templates and choose the customer language automatically. Add template variable validation and safe fallbacks in the Admin UI so missing order fields don’t break the email layout. Add an audit log in the Admin CMS that records who updated the invoice email template and when, with the previous version available for review. Implement automatic selection of the invoice email language based on the customer’s saved preference so the correct template is used when sending emails after orders. Add a “Restore Previous Version” action in the Admin audit log so I can revert invoice email template changes to an earlier saved version. Recreate the PDF invoice with premium styling, layout, and branding identical to the official reference design, ensuring it includes QR codes, dynamic customer details, product images, and automated tax calculations. Add an Invoices section to the Customer Dashboard where customers can view and download invoices for past successful orders.   Implement secure invoice download links so customers can only download invoices for orders they own.   Enforce invoice access using Supabase Row Level Security so unauthorized customers cannot retrieve invoice files. Add an admin action to resend invoice emails to customers for a selected order, using the stored invoice PDF and the latest customer email.   Record an audit trail of invoice downloads and resends (user id, order id, timestamp, action) so I can review access events in the Admin CMS.",
  why_it_matters: "Adjust the mobile header and section spacing in the account and basket views so content is not pushed below the viewport.",
  common_mistake: "Using placeholder data or manual synchronization instead of a production-ready, automated database-backed workflow.",
  best_practices: [
    "Synchronize every order instantly across all dashboards",
    "Automate PDF invoice generation and automated email delivery to the customer after every successful order, including the email body with order summary, live preview, and tracking buttons",
    "Clear separation of Active Orders and Order History",
    "Real-time status updates and live tracking visibility"
  ],
  quick_example: "await supabase.from('orders').update({ status: 'packed' }).eq('id', orderId); // Syncs UI & Admin instantly"
};

const DEFAULT_CONTENT: LocalizedContent = {
  en: DEFAULT_BLOCK,
  hi: { ...DEFAULT_BLOCK, title: "बैकएंड और एपीआई सुरक्षा (Backend & API Security)" }
};

function SecurityContentEditor() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [lang, setLang] = useState("en");
  const [form, setForm] = useState<LocalizedContent>(DEFAULT_CONTENT);
  const [view, setView] = useState<"draft" | "live">("draft");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [copied, setCopied] = useState(false);
  const [scheduledDate, setScheduledDate] = useState<string>("");
  const [diffRow, setDiffRow] = useState<DiffRow | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const qHistory = useQuery({
    queryKey: ["admin-security-content-history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_activity_log" as any)
        .select("*, actor_email:profiles(email)")
        .eq("entity", "site_content")
        .eq("entity_id", "security_docs_session")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data as any[]).map(d => ({ ...d, actor_email: d.actor_email?.email }));
    }
  });

  const exportPDF = async () => {
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      const content = form[lang] || DEFAULT_BLOCK;
      
      doc.setFontSize(22);
      doc.text("VeggieDoor Security Documentation", 20, 20);
      doc.setFontSize(16);
      doc.text(content.title, 20, 35);
      
      doc.setFontSize(10);
      doc.text(`Language: ${lang.toUpperCase()} | Generated: ${format(new Date(), "PPP")}`, 20, 45);
      doc.line(20, 48, 190, 48);
      
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("WHAT IS IT?", 20, 60);
      doc.setFont("helvetica", "normal");
      doc.text(doc.splitTextToSize(content.what_is_it, 170), 20, 67);
      
      doc.setFont("helvetica", "bold");
      doc.text("WHY IT MATTERS", 20, 90);
      doc.setFont("helvetica", "normal");
      doc.text(doc.splitTextToSize(content.why_it_matters, 170), 20, 97);
      
      doc.setFont("helvetica", "bold");
      doc.text("COMMON MISTAKE", 20, 120);
      doc.setFont("helvetica", "normal");
      doc.text(doc.splitTextToSize(content.common_mistake, 170), 20, 127);
      
      doc.setFont("helvetica", "bold");
      doc.text("BEST PRACTICES", 20, 150);
      doc.setFont("helvetica", "normal");
      content.best_practices.forEach((bp, i) => {
        doc.text(`• ${bp}`, 25, 157 + (i * 7));
      });
      
      const exampleY = 157 + (content.best_practices.length * 7) + 10;
      doc.setFont("helvetica", "bold");
      doc.text("QUICK EXAMPLE", 20, exampleY);
      doc.setFont("courier", "normal");
      doc.text(doc.splitTextToSize(content.quick_example, 170), 20, exampleY + 7);
      
      doc.save(`veggiedoor-security-${lang}-${format(new Date(), "yyyy-MM-dd")}.pdf`);
      toast.success("PDF report generated");
    } catch (e) {
      toast.error("Failed to generate PDF");
    }
  };


  const qLive = useQuery({
    queryKey: ["admin-security-content-live"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_content" as any)
        .select("value")
        .eq("key", "security_docs_session")
        .maybeSingle();
      if (error) throw error;
      return (data as any)?.value as LocalizedContent || DEFAULT_CONTENT;
    }
  });

  const qDraft = useQuery({
    queryKey: ["admin-security-content-draft"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_content" as any)
        .select("value")
        .eq("key", "security_docs_session_draft")
        .maybeSingle();
      if (error) throw error;
      return (data as any)?.value as LocalizedContent || qLive.data || DEFAULT_CONTENT;
    }
  });

  useEffect(() => {
    if (view === "draft" && qDraft.data) setForm(qDraft.data);
    if (view === "live" && qLive.data) setForm(qLive.data);
  }, [qDraft.data, qLive.data, view]);

  const saveDraft = useMutation({
    mutationFn: async (val: LocalizedContent) => {
      const { error } = await supabase
        .from("site_content" as any)
        .upsert({ 
          key: "security_docs_session_draft", 
          value: val as any,
          updated_at: new Date().toISOString()
        } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-security-content-draft"] });
      toast.success("Draft saved successfully");
    },
    onError: (e: Error) => toast.error(e.message)
  });

  const validateContent = (content: LocalizedContent) => {
    const requiredLanguages = ["en", "hi"];
    const requiredFields: (keyof ContentBlock)[] = ["title", "what_is_it", "why_it_matters", "common_mistake", "best_practices", "quick_example"];
    
    for (const l of requiredLanguages) {
      if (!content[l]) return { valid: false, error: `Missing translation for ${l.toUpperCase()}` };
      for (const field of requiredFields) {
        const val = content[l][field];
        if (!val || (Array.isArray(val) && val.length === 0) || (typeof val === "string" && val.trim() === "")) {
          return { valid: false, error: `Field "${field}" is incomplete in ${l.toUpperCase()}` };
        }
      }

      // Accessibility: Check for heading structure if markdown is hinted
      if (content[l].title && !content[l].title.startsWith('#')) {
        toast.warning(`${l.toUpperCase()}: Title doesn't start with a heading (#). This might impact document structure.`);
      }

      // QUICK EXAMPLE validation: ensure key security steps are described
      if (l === "en") {
        const example = content[l].quick_example.toLowerCase();
        const keywords = ["token", "hash", "expir", "use"];
        const missing = keywords.filter(k => !example.includes(k));
        if (missing.length > 0) {
          return { 
            valid: false, 
            error: `QUICK EXAMPLE (EN) is missing security steps: ${missing.join(", ")}. It must cover token generation, hashing, expiry, and single-use invalidation.` 
          };
        }
      }
    }
    return { valid: true };
  };

  const exportData = async () => {
    try {
      const { data, error } = await supabase
        .from("site_content" as any)
        .select("*")
        .in("key", ["security_docs_session", "security_docs_session_draft"]);
      
      if (error) throw error;
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `security-content-export-${format(new Date(), "yyyy-MM-dd")}.json`;
      a.click();
      toast.success("Content exported successfully");
    } catch (e: any) {
      toast.error("Export failed: " + e.message);
    }
  };

  const importData = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!Array.isArray(json)) throw new Error("Invalid format");
        
        for (const item of json) {
          const { error } = await supabase
            .from("site_content" as any)
            .upsert({ 
              key: item.key, 
              value: item.value,
              updated_at: new Date().toISOString()
            } as any);
          if (error) throw error;
        }
        
        qc.invalidateQueries({ queryKey: ["admin-security-content-live"] });
        qc.invalidateQueries({ queryKey: ["admin-security-content-draft"] });
        toast.success("Content imported successfully");
      } catch (err: any) {
        toast.error("Import failed: " + err.message);
      }
    };
    reader.readAsText(file);
  };

  const publish = useMutation({
    mutationFn: async ({ scheduledAt }: { scheduledAt?: string }) => {
      const draft = qDraft.data || form;
      
      const validation = validateContent(draft);
      if (!validation.valid) throw new Error(validation.error);

      if (scheduledAt) {
        const { error } = await supabase
          .from("site_content" as any)
          .upsert({ 
            key: "security_docs_session_scheduled", 
            value: { ...draft, scheduled_at: scheduledAt } as any,
            updated_at: new Date().toISOString()
          } as any);
        if (error) throw error;
        return { scheduled: true };
      }

      if (!draft[lang].approved_at) {
        throw new Error(`The ${lang.toUpperCase()} version must be approved before publishing.`);
      }

      const { error } = await supabase
        .from("site_content" as any)
        .upsert({ 
          key: "security_docs_session", 
          value: draft as any,
          updated_at: new Date().toISOString()
        } as any);
      if (error) throw error;
      
      void logAdminAction("site_content.update", "site_content", "security_docs_session", { 
        before: qLive.data, 
        after: draft 
      });
      return { scheduled: false };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin-security-content-live"] });
      qc.invalidateQueries({ queryKey: ["admin-security-content-history"] });
      qc.invalidateQueries({ queryKey: ["site-bundle"] });
      toast.success(res.scheduled ? "Content scheduled for " + scheduledDate : "Content published to storefront");
      if (!res.scheduled) setView("live");
      setScheduledDate("");
    },
    onError: (e: Error) => toast.error(e.message)
  });

  const currentBlock = form[lang] || DEFAULT_BLOCK;

  const updateField = (field: keyof ContentBlock, value: any) => {
    setForm({
      ...form,
      [lang]: { ...currentBlock, [field]: value }
    });
  };

  if (qLive.isLoading || qDraft.isLoading) return <div className="p-8 text-center"><Loader2 className="animate-spin mx-auto" /></div>;

  return (
    <div className="max-w-6xl space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif flex items-center gap-2">
            <ShieldCheck className="size-6 text-primary" />
            Security Content Editor
          </h1>
          <p className="text-sm text-muted-foreground">Manage educational documentation with localization, drafts, and approval workflows.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={importData} 
            className="hidden" 
            accept=".json"
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-2 rounded-full border bg-card text-muted-foreground hover:text-foreground hover:border-primary/50 transition-all shadow-sm"
            title="Import JSON"
          >
            <Upload className="size-4" />
          </button>
          <button 
            onClick={exportPDF}
            className="p-2 rounded-full border bg-card text-muted-foreground hover:text-foreground hover:border-primary/50 transition-all shadow-sm"
            title="Export PDF Report"
          >
            <FileText className="size-4" />
          </button>
          <button 
            onClick={exportData}
            className="p-2 rounded-full border bg-card text-muted-foreground hover:text-foreground hover:border-primary/50 transition-all shadow-sm"
            title="Export JSON"
          >
            <Download className="size-4" />
          </button>

          <div className="flex items-center gap-2 bg-muted/50 p-1 rounded-full border ml-2">
            <button 
              onClick={() => setView("draft")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${view === "draft" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Draft Workspace
            </button>
            <button 
              onClick={() => setView("live")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${view === "live" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              Live Version
            </button>
          </div>
        </div>
      </header>

      <DiffViewer 
        row={diffRow} 
        open={!!diffRow} 
        onClose={() => setDiffRow(null)} 
        onRolledBack={() => {
          qc.invalidateQueries({ queryKey: ["admin-security-content-live"] });
          qc.invalidateQueries({ queryKey: ["admin-security-content-draft"] });
          qc.invalidateQueries({ queryKey: ["admin-security-content-history"] });
        }}
      />


      <div className="flex items-center gap-4 border-b pb-4">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Globe className="size-4" /> Language:
        </div>
        {["en", "hi"].map(l => (
          <button
            key={l}
            onClick={() => setLang(l)}
            className={`px-3 py-1 rounded-lg text-xs font-bold uppercase border transition-all ${lang === l ? "bg-primary/10 border-primary text-primary" : "bg-card border-border hover:border-primary/50"}`}
          >
            {l === "en" ? "English" : "Hindi"}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr,400px]">
        <div className="space-y-6">
          <div className="space-y-4 rounded-3xl border bg-card p-6 shadow-sm">
            <h2 className="font-semibold flex items-center gap-2">
              <History className="size-4 text-primary" />
              Content Fields ({lang.toUpperCase()})
            </h2>
            
            <div className="grid gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                  Section Title
                  <span className="text-[9px] lowercase font-normal opacity-50">supports basic markdown headings</span>
                </label>
                <input 
                  value={currentBlock.title}
                  onChange={e => updateField("title", e.target.value)}
                  disabled={view === "live"}
                  className="w-full rounded-xl border bg-background px-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">What is it?</label>
                <textarea 
                  value={currentBlock.what_is_it}
                  onChange={e => updateField("what_is_it", e.target.value)}
                  disabled={view === "live"}
                  rows={2}
                  className="w-full rounded-xl border bg-background px-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Why it matters</label>
                <textarea 
                  value={currentBlock.why_it_matters}
                  onChange={e => updateField("why_it_matters", e.target.value)}
                  disabled={view === "live"}
                  rows={2}
                  className="w-full rounded-xl border bg-background px-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Common Mistake</label>
                <textarea 
                  value={currentBlock.common_mistake}
                  onChange={e => updateField("common_mistake", e.target.value)}
                  disabled={view === "live"}
                  rows={2}
                  className="w-full rounded-xl border bg-background px-4 py-2.5 text-sm border-destructive/20 focus:ring-2 focus:ring-destructive/20 transition-all outline-none resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Best Practices (one per line)</label>
                <textarea 
                  value={currentBlock.best_practices.join("\n")}
                  onChange={e => updateField("best_practices", e.target.value.split("\n"))}
                  disabled={view === "live"}
                  rows={4}
                  className="w-full rounded-xl border bg-background px-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Quick Example</label>
                <input 
                  value={currentBlock.quick_example}
                  onChange={e => updateField("quick_example", e.target.value)}
                  disabled={view === "live"}
                  className="w-full rounded-xl border bg-background px-4 py-2.5 text-sm font-mono focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                />
              </div>
            </div>

            {view === "draft" && (
              <div className="space-y-4 pt-4 border-t">
                <div className="space-y-2">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <History className="size-3" /> Recent Edits & History
                  </h3>
                  <div className="rounded-xl border bg-muted/20 overflow-hidden divide-y text-[10px]">
                    {qHistory.data?.map(h => (
                      <button 
                        key={h.id}
                        onClick={() => setDiffRow(h)}
                        className="w-full px-3 py-2 flex items-center justify-between hover:bg-muted/40 transition-colors text-left"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{h.actor_email}</div>
                          <div className="text-[8px] text-muted-foreground">{format(new Date(h.created_at), "MMM d, HH:mm")}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded-full bg-card border text-[8px]">{h.action.split('.').pop()}</span>
                          <Eye className="size-3 text-muted-foreground" />
                        </div>
                      </button>
                    ))}
                    {!qHistory.data?.length && (
                      <div className="px-3 py-4 text-center text-muted-foreground italic">No recent history</div>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => navigate({ to: "/admin/activity", search: { entity: "site_content" } as any })}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border bg-background py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-border transition-all mb-2"
                >
                  <History className="size-3.5" />
                  View Full Audit Log
                </button>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => saveDraft.mutate(form)}
                    disabled={saveDraft.isPending}
                    className="flex items-center justify-center gap-2 rounded-full border border-primary/20 bg-primary/5 py-2.5 text-sm font-semibold text-primary hover:bg-primary/10 transition-all"
                  >
                    {saveDraft.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                    Save Draft
                  </button>
                  <button
                    onClick={() => publish.mutate({})}
                    disabled={publish.isPending}
                    className="flex items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all"
                  >
                    {publish.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                    Publish Now
                  </button>
                </div>

                <div className="p-4 rounded-2xl border bg-muted/30 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <Clock className="size-3" /> Scheduled Publishing
                  </div>
                  <div className="flex gap-2">
                    <input 
                      type="datetime-local" 
                      value={scheduledDate}
                      onChange={e => setScheduledDate(e.target.value)}
                      className="flex-1 rounded-xl border bg-background px-3 py-2 text-xs focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                    />
                    <button
                      onClick={() => publish.mutate({ scheduledAt: scheduledDate })}
                      disabled={!scheduledDate || publish.isPending}
                      className="rounded-xl bg-card border px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-all disabled:opacity-50"
                    >
                      Schedule
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-primary/20 bg-primary/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                      <CheckCircle2 className="size-3" /> Review & Approval
                    </div>
                    {form[lang].approved_at ? (
                      <span className="text-[10px] font-bold text-primary uppercase">Approved</span>
                    ) : (
                      <span className="text-[10px] font-bold text-amber-500 uppercase">Draft</span>
                    )}
                  </div>
                  <p className="text-[11px] text-primary/70 leading-relaxed">
                    {form[lang].approved_at 
                      ? `Approved by ${form[lang].approved_by} on ${new Date(form[lang].approved_at).toLocaleDateString()}` 
                      : "Content must be approved before it can be published to the storefront."}
                  </p>
                  <button
                    onClick={() => {
                      const next = { ...form };
                      next[lang] = { 
                        ...next[lang], 
                        approved_by: "Admin", 
                        approved_at: new Date().toISOString() 
                      };
                      setForm(next);
                      toast.success(`Approved ${lang.toUpperCase()} version`);
                    }}
                    disabled={!!form[lang].approved_at}
                    className="w-full py-2 rounded-xl border border-primary/20 bg-background text-[11px] font-bold text-primary hover:bg-primary/5 disabled:opacity-50 transition-all"
                  >
                    {form[lang].approved_at ? "Approved for Publishing" : "Approve this Version"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>


        <div className="space-y-4 lg:sticky lg:top-6">
          <div className="flex items-center justify-between px-2">
            <h2 className="font-semibold flex items-center gap-2">
              <Eye className="size-4 text-primary" />
              Live Preview
            </h2>
            <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-lg border">
              <button 
                onClick={() => setPreviewDevice("desktop")}
                className={`p-1.5 rounded-md transition-all ${previewDevice === "desktop" ? "bg-background shadow-sm text-primary" : "text-muted-foreground hover:text-foreground"}`}
              >
                <Monitor className="size-3.5" />
              </button>
              <button 
                onClick={() => setPreviewDevice("mobile")}
                className={`p-1.5 rounded-md transition-all ${previewDevice === "mobile" ? "bg-background shadow-sm text-primary" : "text-muted-foreground hover:text-foreground"}`}
              >
                <Smartphone className="size-3.5" />
              </button>
            </div>
          </div>
          <div className={`rounded-3xl border bg-card overflow-hidden shadow-xl border-primary/10 transition-all duration-500 mx-auto ${previewDevice === "mobile" ? "max-w-[340px]" : "w-full"}`}>
            <div className="bg-primary/5 px-6 py-4 border-b flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-primary">Storefront Preview</span>
              <div className="flex gap-1">
                <div className="size-2 rounded-full bg-destructive/20" />
                <div className="size-2 rounded-full bg-amber-500/20" />
                <div className="size-2 rounded-full bg-emerald-500/20" />
              </div>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                  <ShieldCheck className="size-6" />
                </div>
                <div>
                  <h3 className="text-lg font-serif">{currentBlock.title}</h3>
                  <p className="text-[9px] text-muted-foreground uppercase tracking-widest font-bold">Storefront Preview ({lang})</p>
                </div>
              </div>

              <div className="space-y-4 text-xs">
                <section>
                  <h4 className="font-bold text-primary mb-1 uppercase text-[9px] tracking-wider">What is it?</h4>
                  <p className="text-muted-foreground leading-relaxed">{currentBlock.what_is_it}</p>
                </section>

                <section>
                  <h4 className="font-bold text-primary mb-1 uppercase text-[9px] tracking-wider">Why it matters</h4>
                  <p className="text-muted-foreground leading-relaxed">{currentBlock.why_it_matters}</p>
                </section>

                <div className="bg-destructive/5 border border-destructive/10 rounded-2xl p-4 flex gap-3">
                  <AlertCircle className="size-4 text-destructive shrink-0" />
                  <div>
                    <h4 className="font-bold text-destructive mb-1 uppercase text-[9px] tracking-wider">Common Mistake</h4>
                    <p className="text-destructive/80 leading-relaxed italic">{currentBlock.common_mistake}</p>
                  </div>
                </div>

                <section>
                  <h4 className="font-bold text-primary mb-2 uppercase text-[9px] tracking-wider">Best Practices</h4>
                  <ul className="space-y-2">
                    {currentBlock.best_practices.map((p, i) => (
                      <li key={i} className="flex items-center gap-2 text-muted-foreground">
                        <div className="size-1 rounded-full bg-primary/40" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="bg-muted/50 rounded-2xl p-4 border border-border/50 relative group/code">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-bold text-muted-foreground uppercase text-[9px] tracking-wider">Quick Example</h4>
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(currentBlock.quick_example);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="p-1 rounded bg-background border opacity-0 group-hover/code:opacity-100 transition-opacity hover:text-primary"
                    >
                      {copied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
                    </button>
                  </div>
                  <code className="text-[10px] font-mono break-all text-foreground bg-background p-2 block rounded-lg border border-border/40">
                    {currentBlock.quick_example}
                  </code>
                </section>
              </div>
            </div>
          </div>
          
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100 flex gap-3 text-amber-800">
            <AlertCircle className="size-5 shrink-0" />
            <p className="text-xs leading-relaxed font-medium">
              Changes in <strong>Draft Workspace</strong> are not visible to users until you click <strong>Publish</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}