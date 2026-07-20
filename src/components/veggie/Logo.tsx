import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import logoAsset from "@/assets/veggiedoor-logo.png.asset.json";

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
      className={cn("group inline-flex items-center shrink-0 transition-transform hover:-translate-y-0.5", className)}
    >
      <img
        src={logoAsset.url}
        alt="VeggieDoor"
        className={cn("w-auto object-contain", compact ? "h-8" : "h-10 md:h-11")}
        draggable={false}
      />
    </Link>
  );
}

export default Logo;