"use client";

/**
 * FogVolume: the one fog primitive used by the estate map, places, the themed
 * shell (404 / error / loading) and the travel transition.
 *
 * Two or three wide strips of a procedural, pre-softened noise texture
 * (`lib/fog-texture.ts`) drift sideways at different speeds and directions.
 * The texture already fades out toward its top edge, so the band needs no
 * mask; each strip animates `transform` only, on its own compositor layer.
 * Loops pause while the band is off-screen or the tab is hidden, and hold
 * still under reduced motion. Nothing here is ever opaque: the strongest
 * layer peaks well below 1 even at full density.
 */

import { useRef, useSyncExternalStore, type CSSProperties } from "react";

import {
  fogTextureServerSnapshot,
  fogTextureUrl,
  subscribeFogTexture,
} from "@/lib/fog-texture";
import { useLoopPause } from "./useLoopPause";

/** A drifting strip: tile width (px), loop seconds, direction, box, offset. */
interface Strip {
  w: number;
  dur: number;
  reverse?: boolean;
  /** Top of the strip as a % of the band (0 = full band height). */
  top: number;
  /** Strip opacity relative to the band. */
  alpha: number;
  /** Horizontal phase offset (px) so strips never line up. */
  shift: number;
}

export type FogPreset = "bank" | "wisp" | "veil";

const PRESETS: Record<FogPreset, readonly Strip[]> = {
  // Far bank: a tall slow body plus a lower, quicker counter-drift.
  bank: [
    { w: 1700, dur: 150, top: 0, alpha: 0.85, shift: 0 },
    { w: 1150, dur: 95, reverse: true, top: 32, alpha: 1, shift: -430 },
  ],
  // Near wisp: one low layer in front of the creatures' feet.
  wisp: [{ w: 1300, dur: 70, top: 20, alpha: 1, shift: -260 }],
  // Shell / transition veil: three layers for a richer standalone band.
  veil: [
    { w: 1800, dur: 160, top: 0, alpha: 0.7, shift: 0 },
    { w: 1250, dur: 100, reverse: true, top: 25, alpha: 0.9, shift: -520 },
    { w: 900, dur: 64, top: 55, alpha: 0.75, shift: -180 },
  ],
};

export interface FogVolumeProps {
  preset: FogPreset;
  /** Band height, any CSS length (e.g. "55%", 420). */
  height: string | number;
  /** Overall band opacity, 0..1. */
  opacity: number;
  reducedMotion?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Extra attributes for test hooks (data-testid, data-fog-density, …). */
  attrs?: Record<string, string | number | undefined>;
}

export default function FogVolume({
  preset,
  height,
  opacity,
  reducedMotion = false,
  className = "",
  style,
  attrs,
}: FogVolumeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const url = useSyncExternalStore(
    subscribeFogTexture,
    fogTextureUrl,
    fogTextureServerSnapshot,
  );
  useLoopPause(ref, !reducedMotion);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      {...attrs}
      data-fog-preset={preset}
      data-still={reducedMotion ? "true" : undefined}
      className={`rg-fog ${className}`}
      style={{ height, opacity, ...style }}
    >
      {url
        ? PRESETS[preset].map((s, i) => (
            <div
              key={i}
              className="rg-fog__strip"
              data-reverse={s.reverse ? "true" : undefined}
              style={
                {
                  top: `${s.top}%`,
                  opacity: s.alpha,
                  backgroundImage: `url(${url})`,
                  backgroundPositionX: `${s.shift}px`,
                  "--fog-w": `${s.w}px`,
                  "--fog-dur": `${s.dur}s`,
                } as CSSProperties
              }
            />
          ))
        : null}
    </div>
  );
}
