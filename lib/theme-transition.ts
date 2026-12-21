/**
 * Pure plan for the Lights toggle cutscene. No I/O, no clock, no React.
 * Times are in milliseconds from the start of the transition.
 *
 * Lights off (day → night), 1800 ms:
 *
 *   | t (ms)    | beat           | what happens                                   |
 *   |-----------|----------------|------------------------------------------------|
 *   | 0–420     | lights-dim     | the real scene cools and dims (multiply grade) |
 *   | 420–700   | lamps-falter   | two shallow brightness dips (no flashes)       |
 *   | 700–860   | dark           | near-black; theme committed unseen at 760      |
 *   | 860–1500  | moon-reveal    | soft circular iris opens from the moon         |
 *   | 1500–1800 | settle         | creatures fade and rise in, 40 ms stagger      |
 *
 * Lights on (night → day), 900 ms: a warm dawn wash grows from the moon/sun
 * slot (0–380), the theme commits under it at 380, then the wash lifts.
 *
 * Reduced motion: a 200 ms crossfade through the target's base colour.
 *
 * Gates: the controller holds the timeline at `gates.art` until the target
 * theme's key art is decoded (bounded by a timeout), and at `gates.dom` until
 * the committed scene's on-screen images are decoded, so the reveal never
 * shows half-loaded art.
 */

import type { Theme } from "./theme-art";

export const STEP_IDS = {
  lightsDim: "lights-dim",
  lampsFalter: "lamps-falter",
  dark: "dark",
  moonReveal: "moon-reveal",
  settle: "settle",
  dawnWash: "dawn-wash",
  dayAppear: "day-appear",
  crossfade: "crossfade",
  /** Kept for `wordmarkFor`; no plan uses it, so the wordmark flips at commit. */
  flash: "flash",
} as const;

export type StepId = (typeof STEP_IDS)[keyof typeof STEP_IDS];

export interface TransitionStep {
  id: StepId;
  /** ms from the start. */
  start: number;
  /** ms from the start. */
  end: number;
}

export interface TransitionPlan {
  from: Theme;
  /** The theme the plan ends in. Equals `from` for a no-op. */
  target: Theme;
  /** Total duration in ms. 0 for a no-op. */
  total: number;
  /** When the underlying theme should be switched, ms from the start. */
  commitAt: number;
  /** Hold points (see module doc). Both are plan boundaries. */
  gates: { art: number; dom: number };
  steps: TransitionStep[];
}

export const DAY_TO_NIGHT_MS = 1800;
export const NIGHT_TO_DAY_MS = 900;
export const REDUCED_MOTION_MS = 200;

/** Time the night theme is committed in the day-to-night plan. */
export const NIGHT_COMMIT_AT_MS = 760;
/** Time the day theme is committed in the night-to-day plan. */
export const DAY_COMMIT_AT_MS = 380;

/** Day → night beat boundaries. */
export const NIGHT_BEATS = {
  dimEnd: 420,
  falterEnd: 700,
  revealStart: 860,
  revealEnd: 1500,
} as const;

/** Longest the timeline waits for art before going on anyway. */
export const ART_GATE_TIMEOUT_MS = 1600;
/** Longest the timeline waits for the committed scene's images. */
export const DOM_GATE_TIMEOUT_MS = 700;

const s = (id: StepId, start: number, end: number): TransitionStep => ({ id, start, end });

export function planTransition(from: Theme, to: Theme, reducedMotion: boolean): TransitionPlan {
  if (from === to) {
    return { from, target: to, total: 0, commitAt: 0, gates: { art: 0, dom: 0 }, steps: [] };
  }
  if (reducedMotion) {
    const mid = REDUCED_MOTION_MS / 2;
    return {
      from,
      target: to,
      total: REDUCED_MOTION_MS,
      commitAt: mid,
      gates: { art: mid, dom: mid },
      steps: [s(STEP_IDS.crossfade, 0, REDUCED_MOTION_MS)],
    };
  }
  if (to === "night") {
    const b = NIGHT_BEATS;
    return {
      from,
      target: to,
      total: DAY_TO_NIGHT_MS,
      commitAt: NIGHT_COMMIT_AT_MS,
      gates: { art: b.falterEnd, dom: b.revealStart },
      steps: [
        s(STEP_IDS.lightsDim, 0, b.dimEnd),
        s(STEP_IDS.lampsFalter, b.dimEnd, b.falterEnd),
        s(STEP_IDS.dark, b.falterEnd, b.revealStart),
        s(STEP_IDS.moonReveal, b.revealStart, b.revealEnd),
        s(STEP_IDS.settle, b.revealEnd, DAY_TO_NIGHT_MS),
      ],
    };
  }
  return {
    from,
    target: to,
    total: NIGHT_TO_DAY_MS,
    commitAt: DAY_COMMIT_AT_MS,
    gates: { art: DAY_COMMIT_AT_MS, dom: DAY_COMMIT_AT_MS },
    steps: [
      s(STEP_IDS.dawnWash, 0, DAY_COMMIT_AT_MS),
      s(STEP_IDS.dayAppear, DAY_COMMIT_AT_MS, NIGHT_TO_DAY_MS),
    ],
  };
}

/** Every boundary the controller stops at, ascending, excluding 0. */
export function planBoundaries(plan: TransitionPlan): number[] {
  const times = new Set<number>([plan.commitAt, plan.total, plan.gates.art, plan.gates.dom]);
  for (const step of plan.steps) {
    times.add(step.start);
    times.add(step.end);
  }
  times.delete(0);
  return [...times].sort((a, b) => a - b);
}

/** Steps running at `t` ms (start inclusive, end exclusive). */
export function activeSteps(plan: TransitionPlan, t: number): TransitionStep[] {
  return plan.steps.filter((st) => t >= st.start && t < st.end);
}

/** The theme to show at `t` ms: the old one before commit, the target from commit on. */
export function themeAt(plan: TransitionPlan, t: number): Theme {
  if (plan.total === 0) return plan.target;
  return t >= plan.commitAt ? plan.target : plan.from;
}

/** The theme the plan ends in. */
export function finalTheme(plan: TransitionPlan): Theme {
  return plan.target;
}
