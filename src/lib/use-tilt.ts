import { useCallback, useEffect, useRef } from "react";
import { useMotionPrefs } from "./motion-prefs";

/**
 * Pointer-driven 3D tilt for cards. Auto-disables on touch devices and when
 * prefers-reduced-motion is on, so mobile pays zero JS/rAF cost.
 *
 * Usage:
 *   const tiltRef = useTilt<HTMLDivElement>();
 *   <div ref={tiltRef} className="[transform-style:preserve-3d] will-change-transform">…</div>
 *
 * The wrapping element should have perspective set on a parent (e.g. `style={{ perspective: 1200 }}`).
 */
export function useTilt<T extends HTMLElement>(opts: { max?: number; scale?: number } = {}) {
  const { max = 6, scale = 1.015 } = opts;
  const ref = useRef<T | null>(null);
  const raf = useRef<number | null>(null);
  const { reduce, touch } = useMotionPrefs();
  const disabled = reduce || touch;

  const reset = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = "";
  }, []);

  useEffect(() => {
    if (disabled) return;
    const el = ref.current;
    if (!el) return;
    const onMove = (e: PointerEvent) => {
      if (raf.current) cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        const ry = px * max * 2;
        const rx = -py * max * 2;
        el.style.transform = `translateY(-4px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${scale})`;
      });
    };
    const onLeave = () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      reset();
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [disabled, max, scale, reset]);

  return ref;
}
