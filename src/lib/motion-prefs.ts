import { useEffect, useState } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { useReduceMotion, resolveReduceMotion } from "@/lib/reduce-motion";

/**
 * Unified accessor for the two "please chill on the animations" signals we
 * respect across the storefront:
 *   - prefers-reduced-motion (OS/browser accessibility)
 *   - navigator.connection.saveData (user opted into Data Saver)
 *
 * SSR-safe: returns { reduce: false, saveData: false, touch: false } until
 * hydration, then subscribes to media-query changes.
 */
export function useMotionPrefs(): { reduce: boolean; saveData: boolean; touch: boolean } {
  const hydrated = useHydrated();
  const [state, setState] = useState({ reduce: false, saveData: false, touch: false });
  const override = useReduceMotion();

  useEffect(() => {
    if (!hydrated) return;
    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqTouch = window.matchMedia("(hover: none), (pointer: coarse)");
    const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    const compute = () =>
      setState({
        reduce: mqReduce.matches,
        touch: mqTouch.matches,
        saveData: conn?.saveData === true,
      });
    compute();
    mqReduce.addEventListener?.("change", compute);
    mqTouch.addEventListener?.("change", compute);
    return () => {
      mqReduce.removeEventListener?.("change", compute);
      mqTouch.removeEventListener?.("change", compute);
    };
  }, [hydrated]);

  return { ...state, reduce: resolveReduceMotion(override, state.reduce) };
}
