import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

/**
 * Stylized VeggieDoor wordmark.
 * - Custom SVG "V" leaf-mark with a sprout that reads as both letter and logo.
 * - Fraunces / serif wordmark with an italic "Door" and a mint gradient on the
 *   ligature so it feels crafted, not typed.
 */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link
      to="/"
      aria-label="VeggieDoor home"
      className={cn("group inline-flex items-center gap-2.5 shrink-0", className)}
    >
      <span className="relative grid size-9 place-items-center rounded-2xl bg-gradient-to-br from-primary via-primary to-primary-glow text-primary-foreground shadow-[0_8px_24px_-8px_hsl(var(--primary)/0.5)] ring-1 ring-primary/20 transition-transform group-hover:-translate-y-0.5 group-hover:rotate-[-4deg]">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <path
            d="M4 5 L12 20 L20 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 14 C10 12 10 10 12 8 C14 10 14 12 12 14 Z"
            fill="currentColor"
            opacity="0.9"
          />
          <circle cx="12" cy="4.5" r="0.9" fill="currentColor" />
        </svg>
        <span className="pointer-events-none absolute -right-1 -top-1 size-2 rounded-full bg-accent-warm shadow-[0_0_10px_hsl(var(--accent-warm)/0.9)]" />
      </span>
      {!compact && (
        <span className="flex items-baseline font-serif text-2xl leading-none tracking-[-0.02em] text-foreground">
          <span className="font-medium">Veggie</span>
          <span className="italic font-normal bg-gradient-to-br from-primary to-primary-glow bg-clip-text text-transparent">
            Door
          </span>
          <span className="ml-0.5 size-1.5 self-end rounded-full bg-primary/70" aria-hidden="true" />
        </span>
      )}
    </Link>
  );
}

export default Logo;