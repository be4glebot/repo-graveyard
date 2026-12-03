/**
 * Pure layout constants for the day landing page (`/art/day/landing.webp`,
 * 1536x1024). Fractions are of the first viewport height / width.
 *
 * Painted layout: open sky in the upper-middle third (title), empty sky in
 * the upper right (sun), the castle seen through the open gate in the centre,
 * and an open sunlit path in the lower 35% (input and buttons).
 *
 * The page lays out three stacked rows from these numbers, so the geometry
 * test checks exactly what renders.
 */

/** The three hero rows, as shares of the viewport height (sum to 100). */
export const LANDING_ROWS_PCT = { title: 30, castle: 35, form: 35 } as const;

/** Where the castle and gate posts are painted (fractions of the viewport). */
export const CASTLE_GATE_REGION = {
  left: 0.3,
  right: 0.7,
  top: 0.3,
  bottom: 0.65,
} as const;

/** Vertical extent (fractions of viewport height) of each text block. */
export function landingBlockBands(): {
  title: { top: number; bottom: number };
  form: { top: number; bottom: number };
} {
  const t = LANDING_ROWS_PCT.title / 100;
  const c = LANDING_ROWS_PCT.castle / 100;
  return {
    title: { top: 0, bottom: t },
    form: { top: Math.round((t + c) * 100) / 100, bottom: 1 },
  };
}

/** CSS `grid-template-rows` for the hero, built from the same numbers. */
export function landingRowsCss(): string {
  const { title, castle, form } = LANDING_ROWS_PCT;
  return `${title}fr ${castle}fr ${form}fr`;
}
