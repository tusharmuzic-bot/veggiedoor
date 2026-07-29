// Admin-editable alert routing for high-severity error groups. Stored in the
// private `error_alerts` site setting, so no redeploy is needed to change
// where alerts land.
import { useEffect, useState } from "react";
import { BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

type AlertConfig = {
  enabled: boolean;
  slack_webhook_url: string;
  email_to: string;
  min_severity: "warning" | "error" | "critical";
};

const DEFAULTS: AlertConfig = {
  enabled: false,
  slack_webhook_url: "",
  email_to: "",
  min_severity: "critical",
};

export function ErrorAlertSettings() {
  const [config, setConfig] = useState<AlertConfig>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "error_alerts")
        .maybeSingle();
      if (error) toast.error("Could not load alert settings", { description: error.message });
      setConfig({ ...DEFAULTS, ...((data?.value ?? {}) as Partial<AlertConfig>) });
      setLoading(false);
    })();
  }, []);

  async function save() {
    setSaving(true);
    const { error } = await supabase
      .from("site_settings")
      .upsert({ key: "error_alerts", value: config as never, is_public: false } as never, {
        onConflict: "key",
      });
    setSaving(false);
    if (error) return toast.error("Could not save", { description: error.message });
    toast.success("Alert settings saved");
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-3xl border border-border/60 bg-card p-4 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading alert settings…
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-border/60 bg-card p-4">
      <header className="mb-3 flex items-center gap-2">
        <BellRing className="size-4 text-primary" aria-hidden />
        <h3 className="text-sm font-semibold">Alerts for new error groups</h3>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
            className="size-4 accent-current"
          />
          Send alerts when a new group appears
        </label>

        <label className="flex items-center gap-2 text-sm">
          Minimum severity
          <select
            value={config.min_severity}
            onChange={(e) =>
              setConfig({ ...config, min_severity: e.target.value as AlertConfig["min_severity"] })
            }
            className="rounded-full border border-border bg-background px-3 py-1.5 text-xs"
          >
            <option value="warning">warning</option>
            <option value="error">error</option>
            <option value="critical">critical</option>
          </select>
        </label>

        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block text-xs text-muted-foreground">
            Slack incoming webhook URL (Slack → Apps → Incoming Webhooks)
          </span>
          <input
            value={config.slack_webhook_url}
            onChange={(e) => setConfig({ ...config, slack_webhook_url: e.target.value })}
            placeholder="https://hooks.slack.com/services/…"
            className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm"
          />
        </label>

        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block text-xs text-muted-foreground">Alert email address</span>
          <input
            type="email"
            value={config.email_to}
            onChange={(e) => setConfig({ ...config, email_to: e.target.value })}
            placeholder="ops@veggiedoor.com"
            className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm"
          />
        </label>
      </div>

      <p className="mt-3 text-[11px] text-muted-foreground">
        A group is alerted the first time it is seen, then at most once every 6 hours while it keeps
        firing.
      </p>

      <button
        onClick={() => void save()}
        disabled={saving}
        className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {saving && <Loader2 className="size-4 animate-spin" />} Save alert settings
      </button>
    </section>
  );
}
