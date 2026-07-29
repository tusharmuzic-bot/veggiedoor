import { createFileRoute, Link } from "@tanstack/react-router";
import { Sun, Moon, Monitor, ArrowRight } from "lucide-react";
import { useUserPreferences } from "@/hooks/use-preferences";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";
import { ProfileIdentityForm } from "@/components/veggie/ProfileIdentityForm";

export const Route = createFileRoute("/_authenticated/account/settings")({
  component: SettingsPage,
  head: () => ({
    meta: [{ title: "Account settings · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

function SettingsPage() {
  const { prefs, save } = useUserPreferences();
  const themes = [
    { v: "light" as const, l: "Light", i: Sun },
    { v: "dark" as const, l: "Dark", i: Moon },
    { v: "system" as const, l: "System", i: Monitor },
  ];
  const sizes = [
    { v: "sm" as const, l: "Small" },
    { v: "md" as const, l: "Default" },
    { v: "lg" as const, l: "Large" },
    { v: "xl" as const, l: "Extra large" },
  ];

  return (
    <AccountShell
      title="Account settings"
      description="Your identity, contact details, and how VeggieDoor looks and feels."
    >
      <GlassPanel className="mb-6">
        <SectionHeading
          title="Identity & contact"
          action={
            <Link
              to="/account/profile"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Open full profile <ArrowRight className="size-3.5" />
            </Link>
          }
        />
        <ProfileIdentityForm compact />
      </GlassPanel>

      <GlassPanel className="mb-6">
        <SectionHeading title="Appearance" />
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Theme
        </p>
        <div className="grid grid-cols-3 gap-2">
          {themes.map(({ v, l, i: Icon }) => (
            <button
              key={v}
              onClick={() => save.mutate({ theme: v })}
              className={`rounded-2xl border p-4 text-center transition-colors ${prefs.theme === v ? "border-primary bg-primary/5 text-primary" : "border-border/60 bg-card hover:border-primary/40"}`}
            >
              <Icon className="mx-auto mb-1.5 size-5" />
              <p className="text-sm font-semibold">{l}</p>
            </button>
          ))}
        </div>
        <p className="mt-5 mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Text size
        </p>
        <div className="grid grid-cols-4 gap-2">
          {sizes.map(({ v, l }) => (
            <button
              key={v}
              onClick={() => save.mutate({ font_size: v })}
              className={`rounded-2xl border py-3 text-sm font-semibold ${prefs.font_size === v ? "border-primary bg-primary/5 text-primary" : "border-border/60 bg-card hover:border-primary/40"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </GlassPanel>

      <GlassPanel>
        <SectionHeading title="Region & language" />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Language
            </span>
            <select
              value={prefs.language}
              onChange={(e) => save.mutate({ language: e.target.value })}
              className="w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="ur">اردو (Urdu)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Currency
            </span>
            <select
              value={prefs.currency}
              onChange={(e) => save.mutate({ currency: e.target.value })}
              className="w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm"
            >
              <option value="INR">Indian Rupee (₹)</option>
            </select>
          </label>
        </div>
      </GlassPanel>
    </AccountShell>
  );
}
