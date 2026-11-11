// NIAT Campuswise Calendar · Author: Rajveer Sharma · 9 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
"use client";

/**
 * Motion toolkit (UI_REVAMP_PLAN.md §6). Purposeful motion only: things arrive, move and respond.
 * Nothing loops; the device's reduced-motion setting turns it all off (MotionConfig "user").
 * Uses motion's lazy bundle (LazyMotion + `m`, domMax for the sliding tab indicator).
 */
import { LazyMotion, MotionConfig, useReducedMotion } from "motion/react";
// The slim components for LazyMotion: the animation engine itself loads later (loadFeatures)
import * as m from "motion/react-m";
import { type ReactNode, useEffect, useRef, useState } from "react";

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const SPRING = { type: "spring", stiffness: 380, damping: 32 } as const;

// The animation engine arrives after the first paint; until then elements simply render in place
const loadFeatures = () => import("./motion-features").then((r) => r.default);

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.24, ease: EASE_OUT }}>
      <LazyMotion features={loadFeatures} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}

/**
 * A number that counts up once from 0 (400 ms) when it first appears, then simply updates.
 * Screen readers always get the final value.
 */
export function CountUp({
  value,
  format = (n) => n.toLocaleString("en-IN"),
}: {
  value: number;
  format?: (n: number) => string;
}) {
  const reduce = useReducedMotion();
  // null = show the real value; a number = mid-animation
  const [shown, setShown] = useState<number | null>(reduce ? null : 0);
  const finished = useRef(false);
  useEffect(() => {
    if (reduce || finished.current) return;
    // 400 ms, easing out (cubic); a few lines instead of the full animation engine
    const start = performance.now();
    let frame = requestAnimationFrame(function step(t) {
      const p = Math.min(1, (t - start) / 400);
      if (p < 1) {
        setShown(Math.round(value * (1 - (1 - p) ** 3)));
        frame = requestAnimationFrame(step);
      } else {
        finished.current = true;
        setShown(null);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [value, reduce]);
  const display = reduce || shown === null ? value : shown;
  return (
    <>
      <span aria-hidden>{format(display)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

/** Fades and rises a block in when it mounts; `index` staggers siblings by 30 ms (max 9). */
export function Reveal({
  children,
  index = 0,
  className,
  as = "div",
}: {
  children: ReactNode;
  index?: number;
  className?: string;
  as?: "div" | "li" | "section";
}) {
  const Tag = as === "li" ? m.li : as === "section" ? m.section : m.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_OUT, delay: Math.min(index, 9) * 0.03 }}
    >
      {children}
    </Tag>
  );
}

export { m };
