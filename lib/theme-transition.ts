/**
 * Pure plan for the Lights toggle transition. No I/O, no clock, no React.
 * Times are in milliseconds from the start of the transition.
 */

import type { Theme } from "./theme-art";

export const STEP_IDS = {
  sunSet: "sun-set",
  skyDusk: "sky-dusk",
  flicker: "flicker",
  flash: "flash",
  fogIn: "fog-in",
  moonRise: "moon-rise",
  nightFadeIn: "night-fade-in",
  fogThin: "fog-thin",
  sunrise: "sunrise",
  warmGold: "warm-gold",
  dayAppear: "day-appear",
  crossfade: "crossfade",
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
  steps: TransitionStep[];
}

export const DAY_TO_NIGHT_MS = 3000;
export const NIGHT_TO_DAY_MS = 1200;
export const REDUCED_MOTION_MS = 200;

/** Time of the lightning flash in the day-to-night plan (17.6, 17.7). */
export const FLASH_AT_MS = 1600;
/** Time the night theme is committed in the day-to-night plan. */
export const NIGHT_COMMIT_AT_MS = 2600;
/** Time the day theme is committed in the night-to-day plan. */
export const DAY_COMMIT_AT_MS = 800;

const s = (id: StepId, start: number, end: number): TransitionStep => ({ id, start, end });

export function planTransition(from: Theme, to: Theme, reducedMotion: boolean): TransitionPlan {
  if (from === to) {
    return { from, target: to, total: 0, commitAt: 0, steps: [] };
  }
  if (reducedMotion) {
    return {
      from,
      target: to,
      total: REDUCED_MOTION_MS,
      commitAt: REDUCED_MOTION_MS / 2,
      steps: [s(STEP_IDS.crossfade, 0, REDUCED_MOTION_MS)],
    };
  }
  if (to === "night") {
    return {
      from,
      target: to,
      total: DAY_TO_NIGHT_MS,
      commitAt: NIGHT_COMMIT_AT_MS,
      steps: [
        s(STEP_IDS.sunSet, 0, 800),
        s(STEP_IDS.skyDusk, 0, 800),
        s(STEP_IDS.flicker, 800, 1600),
        s(STEP_IDS.flash, FLASH_AT_MS, 1900),
        s(STEP_IDS.fogIn, 1900, 2600),
        s(STEP_IDS.moonRise, 1900, 2600),
        s(STEP_IDS.nightFadeIn, NIGHT_COMMIT_AT_MS, 3000),
        s(STEP_IDS.fogThin, NIGHT_COMMIT_AT_MS, 3000),
      ],
    };
  }
  return {
    from,
    target: to,
    total: NIGHT_TO_DAY_MS,
    commitAt: DAY_COMMIT_AT_MS,
    steps: [
      s(STEP_IDS.sunrise, 0, 800),
      s(STEP_IDS.warmGold, 0, 800),
      s(STEP_IDS.dayAppear, DAY_COMMIT_AT_MS, NIGHT_TO_DAY_MS),
    ],
  };
}

/** Steps running at `t` ms (start inclusive, end exclusive). */
export function activeSteps(plan: TransitionPlan, t: number): TransitionStep[] {
  return plan.steps.filter((st) => t >= st.start && t < st.end);
}

/** The theme to show at `t` ms: the old one before commit, the target from commit on. */
export function themeAt(plan: TransitionPlan, t: number): Theme {
  return t >= plan.commitAt && plan.total > 0 ? plan.target : plan.total === 0 ? plan.target : plan.from;
}

/** The theme the plan ends in. */
export function finalTheme(plan: TransitionPlan): Theme {
  return plan.target;
}
