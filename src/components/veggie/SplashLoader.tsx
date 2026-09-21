import { useEffect, useRef, useState } from "react";
import basketAsset from "@/assets/veggiedoor-basket.png.asset.json";

/**
 * First-paint splash screen. Holds the storefront behind an animated
 * brand basket while fonts, catalog data and hero media warm up.
 *
 * Timing: a 4s minimum so the animation always reads as intentional,
 * extended up to 7s while `window.load` is still pending (hero video,
 * images). Shown once per tab session so internal navigation stays instant.
 */
const MIN_MS = 4200;
const MAX_MS = 7000;
const SESSION_KEY = "veggiedoor:splash-seen";

const STEPS = [
  "Waking the farm",
  "Picking today's crates",
  "Loading your storefront",
  "Almost ready",
];

export function SplashLoader() {
  const [done, setDone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const startedAt = useRef<number>(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.sessionStorage.getItem(SESSION_KEY)) {
      setDone(true);
      return;
    }
    startedAt.current = performance.now();
    document.documentElement.style.overflow = "hidden";

    let loaded = document.readyState === "complete";
    const onLoad = () => {
      loaded = true;
    };
    window.addEventListener("load", onLoad);

    const frame = window.setInterval(() => {
      const elapsed = performance.now() - startedAt.current;
      const ratio = Math.min(1, elapsed / MIN_MS);
      // Ease-out so the bar sprints early and settles at the end.
      setProgress(Math.round((1 - Math.pow(1 - ratio, 2.4)) * 100));
      if ((elapsed >= MIN_MS && loaded) || elapsed >= MAX_MS) {
        window.clearInterval(frame);
        setProgress(100);
        setLeaving(true);
        window.setTimeout(() => {
          document.documentElement.style.overflow = "";
          window.sessionStorage.setItem(SESSION_KEY, "1");
          setDone(true);
        }, 700);
      }
      // 100ms is imperceptible for a progress bar and a third of the wakeups
      // of a 60ms timer during first paint on mobile.
    }, 100);

    return () => {
      window.clearInterval(frame);
      window.removeEventListener("load", onLoad);
      document.documentElement.style.overflow = "";
    };
  }, []);

  if (done) return null;

  const step = STEPS[Math.min(STEPS.length - 1, Math.floor((progress / 100) * STEPS.length))];

  return (
    <div
      className={`splash-root ${leaving ? "splash-leaving" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Loading VeggieDoor"
    >
      <div className="splash-aura" aria-hidden />
      <div className="splash-stage">
        <div className="splash-ring" aria-hidden />
        <div className="splash-ring splash-ring-2" aria-hidden />
        <div className="splash-orbit" aria-hidden>
          <span className="splash-seed" />
          <span className="splash-seed splash-seed-2" />
          <span className="splash-seed splash-seed-3" />
        </div>
        <img
          src={basketAsset.url}
          alt="VeggieDoor basket of fresh vegetables"
          className="splash-basket"
          width={480}
          height={480}
          fetchPriority="high"
          decoding="async"
        />
        <div className="splash-shadow" aria-hidden />
      </div>

      <div className="splash-meta">
        <p className="splash-word">
          Fresh <span>picked</span> · Door delivered
        </p>
        <div className="splash-track" aria-hidden>
          <div className="splash-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="splash-step">
          {step}
          <span className="splash-pct">{progress}%</span>
        </p>
      </div>
    </div>
  );
}