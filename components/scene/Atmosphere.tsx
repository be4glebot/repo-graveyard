"use client";

/**
 * Atmosphere set dressing (night only): a vignette, a static film grain and
 * three small bats. Moon, fog and lightning are separate components because
 * each encodes a real fact.
 *
 * Performance: the layer carries no `filter` or blend mode (either would make
 * the full-screen layer re-rasterise whenever a bat moves); darkness is baked
 * into the colours instead. The grain is static. The bats are the only loop:
 * transform-only, paused while the layer is off-screen or the tab is hidden
 * (`useLoopPause`), and still under reduced motion.
 *
 * Determinism: bat positions are constants, so SSR and client markup match.
 */

import { useRef, type CSSProperties } from "react";

import { useTheme } from "@/components/scene/ThemeProvider";
import { effectProps } from "@/lib/world-effects";
import { useLoopPause } from "./useLoopPause";

/** Film-grain opacity. Plain alpha (no blend mode), so it stays cheap. */
const GRAIN_OPACITY = 0.05;

/** Inline SVG `feTurbulence` noise for the film grain (no raster asset). */
const GRAIN_DATA_URI =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160">' +
      '<filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/>' +
      '<feColorMatrix type="saturate" values="0"/></filter>' +
      '<rect width="100%" height="100%" filter="url(#n)"/></svg>',
  );

/** Fixed bat placements (viewport %) with staggered (negative) delays. */
const BATS: ReadonlyArray<{ left: number; top: number; scale: number; delaySeconds: number }> = [
  { left: 22, top: 15, scale: 0.7, delaySeconds: 0 },
  { left: 58, top: 9, scale: 0.85, delaySeconds: -6.5 },
  { left: 84, top: 17, scale: 0.6, delaySeconds: -12 },
];

function Bat({
  left,
  top,
  scale,
  delaySeconds,
}: {
  left: number;
  top: number;
  scale: number;
  delaySeconds: number;
}) {
  return (
    <span
      {...effectProps("bats")}
      className="rg-bat absolute block"
      style={
        {
          left: `${left}%`,
          top: `${top}%`,
          "--bat-scale": scale,
          animationDelay: `${delaySeconds}s`,
        } as CSSProperties
      }
    >
      <svg
        width="34"
        height="16"
        viewBox="0 0 34 16"
        aria-hidden="true"
        style={{ fill: "var(--color-ink)" }}
      >
        <path d="M17 6c-1.5-3-4-5-6.5-5 .5 1.5 0 3-1 4C7 3.5 4 3 1 5c2 .5 3 2 3.5 4C6 11 9 12 11 10c1.5 1.5 4 1.5 6 0 2 2 5 1 6.5-1 .5-2 1.5-3.5 3.5-4-3-2-6-1.5-8.5 0-1-1-1.5-2.5-1-4C15 1 12.5 3 11 6" />
      </svg>
    </span>
  );
}

export type AtmosphereProps = Record<string, never>;

export default function Atmosphere(_props: AtmosphereProps) {
  void _props;
  const { theme } = useTheme();
  const ref = useRef<HTMLDivElement>(null);
  useLoopPause(ref, theme !== "day");

  // Daytime: no vignette haze, grain or bats over the bright art.
  if (theme === "day") return null;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-testid="scene-atmosphere"
      className="pointer-events-none absolute inset-0"
    >
      {/* Vignette: a soft radial falloff so the corners sink into shadow. */}
      <div
        data-testid="scene-vignette"
        {...effectProps("vignette")}
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(125% 100% at 50% 42%, transparent 55%, rgba(5, 4, 8, 0.6) 100%)",
        }}
      />

      {/* Film grain: static tiled noise, plain alpha. */}
      <div
        data-testid="scene-grain"
        {...effectProps("grain")}
        className="absolute inset-0"
        style={{
          backgroundImage: `url("${GRAIN_DATA_URI}")`,
          backgroundRepeat: "repeat",
          opacity: GRAIN_OPACITY,
        }}
      />

      {BATS.map((bat, index) => (
        <Bat key={index} {...bat} />
      ))}
    </div>
  );
}
