import { motion, useReducedMotion, type Variants } from "framer-motion";
import { type ReactNode } from "react";
import { useMotionPrefs } from "@/lib/motion-prefs";

type Direction = "up" | "down" | "left" | "right" | "fade";

const OFFSET = 24;

function toInitial(dir: Direction) {
  switch (dir) {
    case "up":
      return { opacity: 0, y: OFFSET };
    case "down":
      return { opacity: 0, y: -OFFSET };
    case "left":
      return { opacity: 0, x: OFFSET };
    case "right":
      return { opacity: 0, x: -OFFSET };
    case "fade":
      return { opacity: 0 };
  }
}

/**
 * Scroll-triggered reveal that respects prefers-reduced-motion AND Save Data.
 * When either is on, children render immediately with no transform/opacity anim.
 */
export function Reveal({
  children,
  direction = "up",
  delay = 0,
  duration = 0.55,
  className,
  as = "div",
  depthShadow = false,
}: {
  children: ReactNode;
  direction?: Direction;
  delay?: number;
  duration?: number;
  className?: string;
  as?: "div" | "section" | "article" | "li";
  depthShadow?: boolean;
}) {
  const framerReduce = useReducedMotion();
  const { reduce, saveData } = useMotionPrefs();
  const skip = framerReduce || reduce || saveData;

  const variants: Variants = {
    hidden: skip ? { opacity: 1 } : toInitial(direction),
    show: { opacity: 1, x: 0, y: 0 },
  };
  const shadow =
    depthShadow && !skip
      ? "transition-shadow duration-700 ease-out shadow-none hover:shadow-2xl [--tw-shadow-color:hsl(var(--primary)/0.12)]"
      : "";

  const MotionTag = motion[as] as typeof motion.div;
  return (
    <MotionTag
      className={[className, shadow].filter(Boolean).join(" ")}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      variants={variants}
      transition={{
        duration: skip ? 0 : duration,
        delay: skip ? 0 : delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </MotionTag>
  );
}
