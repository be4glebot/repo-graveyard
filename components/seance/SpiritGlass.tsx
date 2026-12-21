"use client";

/**
 * The spirit glass: an oval scrying mirror holding the creature's portrait.
 * Presence (0..1) is how clearly the spirit shows through; the candle light
 * warms the bottom of the glass as more candles are lit (`--lit` on an
 * ancestor). Ghosts read cold (spectral), everything else stays neutral.
 */

import type { CSSProperties } from "react";
import { creatureImage } from "@/lib/scene-view";
import { themeArt } from "@/lib/theme-art";
import type { LifecycleState } from "@/lib/lifecycle";

const STATES: readonly LifecycleState[] = ["ghost", "risen", "zombie", "tombstone", "coffin"];

function asState(s: string): LifecycleState {
  return (STATES as readonly string[]).includes(s) ? (s as LifecycleState) : "zombie";
}

export interface SpiritGlassProps {
  state: string;
  decayLevel?: number | null;
  /** 0..1, how clearly the spirit shows. */
  presence: number;
  /** Smoke drifts inside the glass (the spirit is gathering). */
  smoke: boolean;
  reduced: boolean;
}

export function SpiritGlass({ state, decayLevel = null, presence, smoke, reduced }: SpiritGlassProps) {
  const s = asState(state);
  // The chamber is always night: the séance never shows day sprites.
  const src = themeArt("night", `/art/${creatureImage(s, decayLevel ?? null)}.webp`);
  const smokeSrc = themeArt("night", "/art/fog-wisps-thin.webp");
  const cold = s === "ghost" || s === "risen";
  const resting = s === "tombstone" || s === "coffin";
  return (
    <div
      className="sg"
      aria-hidden="true"
      data-tone={cold ? "cold" : "warm"}
      data-resting={resting ? "true" : undefined}
      data-smoke={smoke && !reduced ? "true" : undefined}
      style={{ "--presence": Math.max(0, Math.min(1, presence)) } as CSSProperties}
    >
      <div className="sg-aura" />
      <div className="sg-frame">
        <div className="sg-well">
          <div className="sg-back" />
          <div className="sg-warm" />
          <div className="sg-smoke">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={smokeSrc} alt="" draggable={false} />
          </div>
          <div className="sg-creature">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" draggable={false} />
          </div>
          <div className="sg-glare" />
        </div>
        <svg className="sg-rim" viewBox="0 0 200 250" preserveAspectRatio="none" focusable="false">
          <defs>
            <linearGradient id="sg-rim-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: "var(--color-bone)" }} stopOpacity="0.55" />
              <stop offset="0.45" style={{ stopColor: "var(--color-bone)" }} stopOpacity="0.08" />
              <stop offset="0.8" style={{ stopColor: "var(--color-candle)" }} stopOpacity="0.28" />
              <stop offset="1" style={{ stopColor: "var(--color-candle)" }} stopOpacity="0.5" />
            </linearGradient>
          </defs>
          <ellipse cx="100" cy="125" rx="98" ry="123" fill="none" stroke="url(#sg-rim-g)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          <ellipse cx="100" cy="125" rx="93" ry="118" fill="none" style={{ stroke: "var(--sx-rim-inner)" }} strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </div>
  );
}

export default SpiritGlass;
