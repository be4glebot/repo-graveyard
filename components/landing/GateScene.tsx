"use client";
/**
 * Full-bleed day gate scene for the landing page. Always daytime (the landing
 * has no theme toggle): the painted `/art/day/landing.webp` backdrop and the
 * Sun, with the page content on top. There are no night effects here (no
 * fog, candles, ravens, vignette, flicker or lantern cursor).
 *
 * Pointer parallax uses the shared `useParallax` hook (which writes `--px` /
 * `--py` on the root) and two layer bands capped at 8 and 24 px. Under
 * Reduced_Motion there is no listener and no layer offset.
 *
 * Only the backdrop (the largest image) carries the priority hint.
 *
 * Requirements: 3.1, 5.6
 */
import Image from "next/image";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import DayPalette from "@/components/scene/DayPalette";
import Sun from "@/components/scene/Sun";
import useParallax from "@/components/scene/useParallax";
import { useMedia } from "@/components/ui/useMedia";
import {
  MOON_TOP_PX,
  moonRightCss,
  moonSizeCss,
  textClearanceCss,
} from "@/lib/landing-moon";
import { themeArt } from "@/lib/theme-art";

/** Max displacement (px) per layer band: backdrop, sun. */
export const PARALLAX_BANDS_PX = { back: 8, front: 24 } as const;

/** The painted day landing plate (1536 x 1024, opaque). */
export const LANDING_ART = themeArt("day", "/art/day/landing.webp");
const IMAGE_WIDTH = 1536;
const IMAGE_HEIGHT = 1024;

/** Soft glow for the small landing sun (the default glow suits a 130px disc). */
const SUN_GLOW_SCALE = 0.4;

/** CSS variables shared by the sun wrapper and the landing `main` spacer. */
const SUN_VARS = {
  "--gate-moon-size": moonSizeCss(),
  "--gate-moon-right": moonRightCss(),
  "--gate-text-clearance": textClearanceCss(),
} as CSSProperties;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function bandStyle(band: number, active: boolean): CSSProperties {
  if (!active) return {};
  return {
    transform: `translate3d(calc(var(--px, 0) * ${band}px), calc(var(--py, 0) * ${band}px), 0)`,
  };
}

export interface GateSceneProps {
  children: ReactNode;
}

export default function GateScene({ children }: GateSceneProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useMedia(REDUCED_MOTION_QUERY, false);
  const [imageFailed, setImageFailed] = useState(false);
  useParallax(rootRef, { reducedMotion });
  const live = !reducedMotion;

  return (
    <div
      ref={rootRef}
      data-testid="gate-scene"
      data-theme="day"
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className="relative flex min-h-dvh flex-col overflow-hidden text-day-ink"
      style={{ ...SUN_VARS, backgroundColor: "var(--color-day-sky-horizon)" }}
    >
      {/* Layers extend past the root by their band so edges never show. */}
      <div
        data-testid="gate-layer-back"
        aria-hidden="true"
        className="pointer-events-none fixed -inset-2"
        style={bandStyle(PARALLAX_BANDS_PX.back, live)}
      >
        <div
          data-testid="landing-backdrop"
          data-image="landing"
          className="absolute inset-0 overflow-hidden"
        >
          {/* The day palette shows while the plate loads or if it fails. */}
          <DayPalette variant="full" />
          {!imageFailed && (
            <Image
              src={LANDING_ART}
              alt=""
              width={IMAGE_WIDTH}
              height={IMAGE_HEIGHT}
              priority
              draggable={false}
              sizes="100vw"
              className="absolute inset-0 h-full w-full select-none object-cover object-center"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>
      </div>
      <div
        data-testid="gate-layer-front"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={bandStyle(PARALLAX_BANDS_PX.front, live)}
      >
        {/* Upper-right corner; size and inset come from lib/landing-moon so
            the geometry test checks exactly what renders. */}
        <div
          data-testid="gate-sun"
          className="absolute"
          style={{
            top: `${MOON_TOP_PX}px`,
            right: "var(--gate-moon-right)",
            width: "var(--gate-moon-size)",
            height: "var(--gate-moon-size)",
          }}
        >
          <Sun fillParent glowScale={SUN_GLOW_SCALE} />
        </div>
      </div>
      <div className="relative z-10 flex flex-1 flex-col">{children}</div>
    </div>
  );
}
