"use client";

/**
 * Data fog: the zombie population expressed as ground fog density.
 *
 * `fogDensity(zombieCount)` (0..100; 0 iff no zombies) maps to the band's
 * opacity. Two render sites straddle the creature band:
 *
 *   - `layer="dense"` (`scene-fog`): the far bank behind the creatures.
 *   - `layer="thin"` (`scene-fog-near`): a lower wisp in front of their feet,
 *     a fraction of the dense opacity from the SAME density call.
 *
 * Both are `FogVolume` bands: procedural soft noise drifting on the
 * compositor (transform only), paused off-screen, still under reduced motion.
 * Each is null iff the zombie count is 0, and never rendered by day.
 */

import { useTheme } from "@/components/scene/ThemeProvider";
import { fogDensity } from "@/lib/scene-view";
import FogVolume from "./FogVolume";

/**
 * Density (0–100) at which the fog reaches its tasteful maximum on-screen
 * opacity. A fully pinned fog (density 100) stays translucent so the backdrop
 * and creatures read through it rather than being blanked out.
 */
const MAX_FOG_OPACITY = 0.72;

/** Even a single zombie raises a visible (if thin) mist. */
const MIN_FOG_OPACITY = 0.4;

/**
 * The near (thin) fog reads as a fainter wash in front of the creatures' feet:
 * its opacity is a quarter of the dense layer's for the same zombie count
 *. Both layers still derive from the SAME `fogDensity` call.
 */
const THIN_OPACITY_FACTOR = 0.5;

/** Which of the two fog render sites this instance paints. */
export type FogLayer = "dense" | "thin";

export interface FogProps {
  /**
   * Number of zombie creatures in the scene. Mapped through `fogDensity` to the
   * overlay opacity; defaults to 0 (no fog) when omitted.
   */
  zombieCount: number;
  /**
   * Which render site to paint: `"dense"` is the far fog behind the creatures
   * (the existing `scene-fog` root), `"thin"` is the near fog in front of them
   * (the sibling `scene-fog-near` element).
   */
  layer: FogLayer;
  /**
   * When true, the drift animation is held at a fixed horizontal offset so no
   * motion advances. Defaults to false; clearing it resumes the
   * drift. The reduced-motion media query in `app/globals.css` also
   * pauses the keyframes, so this is belt-and-suspenders.
   */
  reducedMotion?: boolean;
}

export default function Fog({
  zombieCount,
  layer,
  reducedMotion = false,
}: FogProps) {
  const { theme } = useTheme();
  // Daytime has no data fog.
  if (theme === "day") {
    return null;
  }

  // Density is a pure function of the zombie count. Both layers
  // derive their opacity from this SAME single `fogDensity` call — no second
  // density function. Map the 0..100 density onto a 0..MAX_FOG_OPACITY
  // base so a full house still reads as atmospheric haze, not an opaque wall.
  const density = fogDensity(zombieCount);
  const baseOpacity =
    density > 0
      ? MIN_FOG_OPACITY + (density / 100) * (MAX_FOG_OPACITY - MIN_FOG_OPACITY)
      : 0;

  // The dense layer uses the full opacity; the thin layer a quarter of it.
  const opacity =
    layer === "thin" ? baseOpacity * THIN_OPACITY_FACTOR : baseOpacity;

  // A fully transparent fog layer contributes nothing; skip it so the zero
  // case leaves the scene untouched. Because both layers gate on the same
  // `density`, each is null iff the zombie count is 0. Guard on
  // `baseOpacity` (not the per-layer value) so the thin layer's quarter scaling
  // can never round a positive density down to a null layer.
  if (baseOpacity <= 0) {
    return null;
  }

  const isThin = layer === "thin";

  // Soft procedural fog (FogVolume): wide drifting strips of pre-softened
  // noise, transform-only, never banded and never opaque. The dense bank
  // reaches higher (55%) than the thin near-fog (32%).
  return (
    <FogVolume
      preset={isThin ? "wisp" : "bank"}
      height={isThin ? "32%" : "55%"}
      opacity={opacity}
      reducedMotion={reducedMotion}
      attrs={{
        "data-testid": isThin ? "scene-fog-near" : "scene-fog",
        "data-fog-density": density,
      }}
    />
  );
}
