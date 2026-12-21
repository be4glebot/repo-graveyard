/**
 * Pure theme art helpers for the daytime "Lights on" theme.
 * No I/O, no clock, no React.
 */

export type Theme = "night" | "day";

/**
 * Night asset path -> day asset path. The four background plates and the sun
 * may not exist under public/art/day/ yet ("pending art", see
 * tests/unit/theme-art.test.ts). Components must fall back to the day palette
 * when a day file fails to load.
 */
export const DAY_ART: Readonly<Record<string, string>> = {
  "/art/bg-far.webp": "/art/day/bg-far.webp",
  "/art/place-sky.webp": "/art/day/place-sky.webp",
  "/art/place-gate.webp": "/art/day/place-gate.webp",
  "/art/place-crypt.webp": "/art/day/place-crypt.webp",
  "/art/place-ground.webp": "/art/day/place-ground.webp",
  "/art/mg-fence.webp": "/art/day/mg-fence.webp",
  "/art/mg-fence-tile.webp": "/art/day/mg-fence-tile.webp",
  "/art/mausoleum.webp": "/art/day/mausoleum.webp",
  "/art/tomb-arch-fresh.webp": "/art/day/tomb-arch-fresh.webp",
  "/art/fg-frame.webp": "/art/day/fg-frame.webp",
};

/** Resolve an art path for a theme. Unmapped paths fall back to night art. */
export function themeArt(theme: Theme, nightPath: string): string {
  if (theme === "night") return nightPath;
  return Object.prototype.hasOwnProperty.call(DAY_ART, nightPath)
    ? DAY_ART[nightPath]
    : nightPath;
}

/**
 * Static CSS filter for a layer. Night keeps its own filter; day uses the
 * token. A bare custom property name ("--art-filter-ground") is wrapped in
 * var(); any other value is returned as given.
 */
export function themeFilter(
  theme: Theme,
  nightFilter: string,
  dayToken: string,
): string {
  if (theme === "night") return nightFilter;
  return dayToken.startsWith("--") ? `var(${dayToken})` : dayToken;
}

export type HowItWorksStep = "ghost" | "zombie" | "risen";

const HOW_IT_WORKS_ART: Readonly<
  Record<Theme, Readonly<Record<HowItWorksStep, string>>>
> = {
  night: {
    ghost: "/art/ghost-0.webp",
    zombie: "/art/zombie-0.webp",
    risen: "/art/risen.webp",
  },
  day: {
    ghost: "/art/day/spirit.webp",
    zombie: "/art/day/statue.webp",
    risen: "/art/day/waking.webp",
  },
};

/** Landing "how it works" creature art for a theme and step. */
export function howItWorksArt(theme: Theme, step: HowItWorksStep): string {
  return HOW_IT_WORKS_ART[theme][step];
}

export type PerchSide = "left" | "right";

export interface PerchBird {
  side: PerchSide;
  /** Fraction of the gate box width (box top-left corner of the bird). */
  x: number;
  /** Fraction of the gate box height. */
  y: number;
  mirror: boolean;
}

export const PERCH_BIRDS: readonly PerchBird[] = [
  { side: "left", x: 0.285, y: 0.18, mirror: false },
  { side: "right", x: 0.713, y: 0.18, mirror: true },
];

/** bird-perch.webp native size. */
export const BIRD_PERCH_NATIVE = { w: 160, h: 160 } as const;

/** Perch bird box size as a fraction of the gate box height. */
export const BIRD_PERCH_HEIGHT_RATIO = 0.2;

export interface PerchBirdBox {
  side: PerchSide;
  left: number;
  top: number;
  size: number;
  mirror: boolean;
}

/** Pixel placement of the perch birds inside a gate box. */
export function perchBirdBox(gate: { w: number; h: number }): PerchBirdBox[] {
  const size = Math.round(gate.h * BIRD_PERCH_HEIGHT_RATIO);
  return PERCH_BIRDS.map((b) => ({
    side: b.side,
    left: b.x * gate.w,
    top: b.y * gate.h,
    size,
    mirror: b.mirror,
  }));
}
