"use client";

/**
 * Distant lightning: the ancient-zombie population as storm cadence.
 *
 * `lightningIntervalSeconds(ancientCount)` gives the interval (≥ 7 s), or
 * `null` with no ancient zombies, in which case nothing renders.
 *
 * Photosensitivity: this is a far-off glow, not a flash. It is confined to
 * the sky band (top ~45% of the scene, fading out downward), peaks at 0.26
 * opacity, and each strike is one double pulse (two peaks in ~300 ms) at most
 * once every 7 s, well under three flashes per second. It never runs under
 * reduced motion, while the tab is hidden, or while the band is off-screen.
 *
 * The pulse is a Web Animation on the element itself, so a strike causes no
 * React render.
 */

import { useEffect, useRef } from "react";

import { lightningIntervalSeconds } from "@/lib/scene-view";

export interface LightningProps {
  /** Number of ancient zombies (decay level 4). 0 disables lightning. */
  ancientCount: number;
}

const RM_QUERY = "(prefers-reduced-motion: reduce)";

/** Peak opacities of the double pulse (both ≤ 0.3). */
const PULSE: Keyframe[] = [
  { opacity: 0, offset: 0 },
  { opacity: 0.26, offset: 0.12 },
  { opacity: 0.04, offset: 0.3 },
  { opacity: 0.16, offset: 0.45 },
  { opacity: 0, offset: 1 },
];

export default function Lightning({ ancientCount }: LightningProps) {
  const intervalSeconds = lightningIntervalSeconds(ancientCount);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || intervalSeconds === null || typeof window === "undefined") return;
    const mq = window.matchMedia?.(RM_QUERY);
    let onScreen = true;
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver((entries) => {
        for (const e of entries) onScreen = e.isIntersecting;
      });
      io.observe(el);
    }
    const strike = (): void => {
      if (mq?.matches || document.visibilityState === "hidden" || !onScreen) return;
      // Vary where the glow sits so strikes do not repeat exactly.
      el.style.setProperty("--bolt-x", `${20 + Math.random() * 60}%`);
      el.animate?.(PULSE, { duration: 620, easing: "linear" });
    };
    const id = window.setInterval(strike, intervalSeconds * 1000);
    return () => {
      window.clearInterval(id);
      io?.disconnect();
    };
  }, [intervalSeconds]);

  if (intervalSeconds === null) return null;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid="scene-lightning"
      data-lightning-interval={intervalSeconds}
      className="rg-lightning pointer-events-none absolute inset-x-0 top-0"
    />
  );
}
