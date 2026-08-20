import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { FLY_EVENT, type FlyToCartDetail } from "@/lib/fly-to-cart";
import { useMotionPrefs } from "@/lib/motion-prefs";

type Flight = FlyToCartDetail & { id: number; to: { x: number; y: number } };

/**
 * Global overlay that animates a product thumbnail from the "Add" button
 * into the cart icon (element carrying `data-cart-target`) whenever a
 * component dispatches the `veggiedoor:fly-to-cart` event.
 *
 * Renders nothing until an event fires — cheap to keep mounted.
 */
export function FlyToCart() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const { reduce } = useMotionPrefs();

  useEffect(() => {
    let nextId = 1;
    function onFly(e: Event) {
      const detail = (e as CustomEvent<FlyToCartDetail>).detail;
      const target = document.querySelector<HTMLElement>("[data-cart-target]");
      if (!target) return;
      const t = target.getBoundingClientRect();
      const to = { x: t.left + t.width / 2, y: t.top + t.height / 2 };
      const flight: Flight = { ...detail, to, id: nextId++ };
      setFlights((cur) => [...cur, flight]);
      // Pulse the cart target so the count "pops" when the flight lands.
      window.setTimeout(() => {
        if (reduce) {
           target.style.filter = "brightness(1.2)";
           setTimeout(() => target.style.filter = "", 200);
           return;
        }
        target.animate(
          [
            { transform: "scale(1)", filter: "brightness(1)" },
            { transform: "scale(1.25) rotate(-5deg)", filter: "brightness(1.2)" },
            { transform: "scale(0.9) rotate(3deg)", filter: "brightness(0.9)" },
            { transform: "scale(1)", filter: "brightness(1)" },
          ],
          { duration: 500, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
        );
      }, 640);
      window.setTimeout(() => {
        setFlights((cur) => cur.filter((f) => f.id !== flight.id));
      }, 820);
    }
    window.addEventListener(FLY_EVENT, onFly as EventListener);
    return () => window.removeEventListener(FLY_EVENT, onFly as EventListener);
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[70]">
      <AnimatePresence>
        {flights.map((f) => {
          const startX = f.from.x + f.from.w / 2 - 32;
          const startY = f.from.y + f.from.h / 2 - 32;
          const dx = f.to.x - (startX + 32);
          const dy = f.to.y - (startY + 32);
          return (
            <motion.img
              key={f.id}
              src={f.image}
              alt=""
              initial={{ x: startX, y: startY, scale: 1, opacity: 1, rotate: 0 }}
              animate={{
                x: reduce ? [startX, startX + dx] : [startX, startX + dx * 0.5, startX + dx],
                y: reduce ? [startY, startY + dy] : [startY, startY + dy * 0.2 - 120, startY + dy],
                scale: reduce ? [1, 0.2] : [1, 0.85, 0.15],
                opacity: reduce ? [1, 0] : [1, 1, 0.2],
                rotate: reduce ? [0, 0] : [0, 12, -18],
              }}
              transition={{ 
                duration: reduce ? 0.3 : 0.72, 
                ease: reduce ? "easeOut" : [0.34, 1.2, 0.64, 1], 
                times: reduce ? [0, 1] : [0, 0.55, 1] 
              }}
              className="fixed left-0 top-0 h-16 w-16 rounded-2xl object-cover shadow-[0_20px_50px_-12px_rgba(0,0,0,0.35)] ring-2 ring-primary/40"
            />
          );
        })}
      </AnimatePresence>
    </div>
  );
}
