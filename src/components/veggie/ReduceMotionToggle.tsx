import { Accessibility } from "lucide-react";
import { useReduceMotion, setReduceMotion, type ReduceMotionSetting } from "@/lib/reduce-motion";

/**
 * Compact 3-state segmented control letting any user (or admin) override
 * the OS-level prefers-reduced-motion. Used in the storefront footer and
 * the admin settings screen for accessibility QA.
 */
export function ReduceMotionToggle({ compact = false }: { compact?: boolean }) {
  const v = useReduceMotion();
  const opts: { key: ReduceMotionSetting; label: string; hint: string }[] = [
    { key: "system", label: "System", hint: "Follow OS preference" },
    { key: "off", label: "Full motion", hint: "Force animations on" },
    { key: "on", label: "Reduced", hint: "Force reduced motion" },
  ];
  return (
    <div className={compact ? "inline-flex items-center gap-2" : "flex items-center gap-2"}>
      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Accessibility className="size-3.5" /> Motion
      </span>
      <div
        role="radiogroup"
        aria-label="Reduce motion preference"
        className="inline-flex overflow-hidden rounded-full border border-border bg-background text-[11px]"
      >
        {opts.map((o) => (
          <button
            key={o.key}
            role="radio"
            aria-checked={v === o.key}
            title={o.hint}
            onClick={() => setReduceMotion(o.key)}
            className={`px-2.5 py-1 font-semibold transition-colors ${v === o.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
