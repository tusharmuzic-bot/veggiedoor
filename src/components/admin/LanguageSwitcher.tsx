import { useUserPreferences } from "@/hooks/use-preferences";
import { Globe } from "lucide-react";

export function AdminLanguageSwitcher() {
  const { prefs, save } = useUserPreferences();
  const lang = prefs.language || "en";

  const toggle = () => {
    save.mutate({ language: lang === "en" ? "hi" : "en" });
  };

  return (
    <button
      onClick={toggle}
      title={lang === "en" ? "Switch to Hindi" : "Switch to English"}
      className="flex items-center gap-2 rounded-full border border-border/60 bg-background px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all hover:bg-muted active:scale-95"
    >
      <Globe className="size-3.5 text-primary" />
      <span>{lang === "en" ? "EN" : "HI"}</span>
    </button>
  );
}
