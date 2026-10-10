import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import logoAsset from "@/assets/veggiedoor-main-logo.webp.asset.json";
import { useSiteSettings } from "@/lib/use-site-bundle";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  const settings = useSiteSettings();
  const lightSrc = settings.logo_url?.trim() || logoAsset.url;
  const darkSrc = settings.logo_url_dark?.trim() || lightSrc;
  const alt = settings.logo_alt?.trim() || settings.brand_name?.trim() || "VeggieDoor";
  const brandLabel = settings.brand_name?.trim() || "VeggieDoor";
  return (
    <Link
      to="/"
      aria-label={`${brandLabel} — go to homepage`}
      className={cn(
        "group inline-flex h-10 w-[8.75rem] shrink-0 items-center rounded-lg outline-none sm:h-11 sm:w-[9.75rem] md:h-12 md:w-[10.75rem]",
        "transition-transform duration-300 hover:-translate-y-0.5",
        "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <img
        src={lightSrc}
        alt={alt}
        width={640}
        height={342}
        decoding="async"
        loading="eager"
        className={cn(
          "h-full w-full object-contain select-none drop-shadow-[0_1px_0_rgba(255,255,255,0.35)] dark:drop-shadow-[0_1px_10px_rgba(255,255,255,0.12)] dark:hidden",
          compact ? "max-w-[7.5rem]" : "max-w-none",
        )}
        draggable={false}
      />
      <img
        src={darkSrc}
        alt=""
        aria-hidden="true"
        width={640}
        height={342}
        decoding="async"
        loading="eager"
        className={cn(
          "hidden h-full w-full object-contain select-none drop-shadow-[0_1px_10px_rgba(255,255,255,0.12)] dark:block",
          compact ? "max-w-[7.5rem]" : "max-w-none",
        )}
        draggable={false}
      />
      <span className="sr-only">{brandLabel} home</span>
    </Link>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 132"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="vd-tomato" cx="0.35" cy="0.32" r="0.85">
          <stop offset="0%" stopColor="#ff8a6b" />
          <stop offset="55%" stopColor="#e63a2b" />
          <stop offset="100%" stopColor="#a41d15" />
        </radialGradient>
        <radialGradient id="vd-carrot" cx="0.5" cy="0.15" r="0.95">
          <stop offset="0%" stopColor="#ffb26b" />
          <stop offset="55%" stopColor="#f07a1e" />
          <stop offset="100%" stopColor="#b0470a" />
        </radialGradient>
        <linearGradient id="vd-leaf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6db362" />
          <stop offset="100%" stopColor="#2f6b2a" />
        </linearGradient>
      </defs>

      <g
        fill="currentColor"
        fontFamily="'Fraunces','Instrument Serif',ui-serif,Georgia,serif"
        fontWeight="800"
      >
        <text x="4" y="54" fontSize="58" letterSpacing="1">
          VEGGIE
        </text>
        <text x="26" y="120" fontSize="58" letterSpacing="1">
          D
        </text>
        <text x="152" y="120" fontSize="58" letterSpacing="1">
          O
        </text>
        <text x="252" y="120" fontSize="58" letterSpacing="1">
          R
        </text>
      </g>

      <g transform="translate(86 70)">
        <circle cx="26" cy="30" r="26" fill="url(#vd-tomato)" />
        <ellipse cx="18" cy="20" rx="8" ry="5" fill="#ffffff" opacity="0.35" />
        <path
          d="M14 8 C20 2, 32 2, 38 8 C34 12, 30 10, 26 14 C22 10, 18 12, 14 8 Z"
          fill="url(#vd-leaf)"
        />
        <path d="M26 3 L26 12" stroke="#2f6b2a" strokeWidth="2" strokeLinecap="round" />
      </g>

      <g transform="translate(212 54)">
        <path d="M18 20 L26 78 C26 82, 22 84, 18 78 L10 20 Z" fill="url(#vd-carrot)" />
        <path
          d="M14 32 L20 34 M13 46 L21 48 M14 60 L20 62"
          stroke="#a4530f"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path d="M18 18 C10 6, 22 -2, 20 12 C28 2, 30 12, 22 18 Z" fill="url(#vd-leaf)" />
        <path d="M18 18 L18 6" stroke="#2f6b2a" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export default Logo;
