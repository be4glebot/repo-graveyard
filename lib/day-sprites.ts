/**
 * Pure day (Lights on) sprite mapping. One sprite per creature category,
 * regardless of decay stage. No I/O, no clock, no React.
 */

import type { LifecycleState } from "@/lib/lifecycle";

/** State -> single day sprite. Tombstone is absent: it keeps `tomb-arch-fresh`. */
export const DAY_SPRITES: Readonly<Partial<Record<LifecycleState, string>>> = {
  ghost: "/art/day/spirit.webp",
  zombie: "/art/day/statue.webp",
  risen: "/art/day/waking.webp",
  coffin: "/art/day/keepsake.webp",
};

/** Opacity of every day sprite. Does not vary with decay. */
export const DAY_SPRITE_OPACITY = 1;

/**
 * The day sprite for a state, or null when the state has no dedicated sprite
 * (tombstone: the caller keeps the `themeArt` mapping of `tomb-arch-fresh`).
 * The decay level is deliberately not an input.
 */
export function daySprite(state: LifecycleState): string | null {
  return DAY_SPRITES[state] ?? null;
}
