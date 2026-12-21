/**
 * The pure Lights cutscene plan (`lib/theme-transition.ts`): durations, beat
 * order, gates, the unseen theme commit and the reduced-motion plan.
 */
import { describe, expect, it } from "vitest";

import {
  activeSteps,
  ART_GATE_TIMEOUT_MS,
  DAY_COMMIT_AT_MS,
  DAY_TO_NIGHT_MS,
  DOM_GATE_TIMEOUT_MS,
  finalTheme,
  NIGHT_BEATS,
  NIGHT_COMMIT_AT_MS,
  NIGHT_TO_DAY_MS,
  planBoundaries,
  planTransition,
  REDUCED_MOTION_MS,
  STEP_IDS,
  themeAt,
} from "@/lib/theme-transition";

const ids = (p: ReturnType<typeof planTransition>) => p.steps.map((s) => s.id);

describe("lights off (day to night)", () => {
  const p = planTransition("day", "night", false);

  it("runs 1800 ms in five contiguous beats", () => {
    expect(DAY_TO_NIGHT_MS).toBe(1800);
    expect(p.total).toBe(1800);
    expect(ids(p)).toEqual([
      STEP_IDS.lightsDim,
      STEP_IDS.lampsFalter,
      STEP_IDS.dark,
      STEP_IDS.moonReveal,
      STEP_IDS.settle,
    ]);
    expect(p.steps[0].start).toBe(0);
    for (let i = 1; i < p.steps.length; i++) {
      expect(p.steps[i].start).toBe(p.steps[i - 1].end);
    }
    expect(p.steps.at(-1)?.end).toBe(p.total);
  });

  it("uses the spec beat times", () => {
    const at = (id: string) => p.steps.find((s) => s.id === id)!;
    expect(at(STEP_IDS.lightsDim)).toMatchObject({ start: 0, end: 420 });
    expect(at(STEP_IDS.lampsFalter)).toMatchObject({ start: 420, end: 700 });
    expect(at(STEP_IDS.dark)).toMatchObject({ start: 700, end: 860 });
    expect(at(STEP_IDS.moonReveal)).toMatchObject({ start: 860, end: 1500 });
    expect(at(STEP_IDS.settle)).toMatchObject({ start: 1500, end: 1800 });
    expect(NIGHT_BEATS).toEqual({ dimEnd: 420, falterEnd: 700, revealStart: 860, revealEnd: 1500 });
  });

  it("commits the theme at 760, inside the dark beat (unseen)", () => {
    expect(p.commitAt).toBe(NIGHT_COMMIT_AT_MS);
    expect(p.commitAt).toBe(760);
    expect(activeSteps(p, p.commitAt).map((s) => s.id)).toEqual([STEP_IDS.dark]);
    expect(themeAt(p, 759)).toBe("day");
    expect(themeAt(p, 760)).toBe("night");
  });

  it("gates on art before going dark and on the scene before the reveal", () => {
    expect(p.gates.art).toBe(NIGHT_BEATS.falterEnd);
    expect(p.gates.dom).toBe(NIGHT_BEATS.revealStart);
    expect(p.gates.art).toBeLessThan(p.commitAt);
    expect(p.gates.dom).toBeGreaterThan(p.commitAt);
    expect(ART_GATE_TIMEOUT_MS).toBeGreaterThan(0);
    expect(DOM_GATE_TIMEOUT_MS).toBeGreaterThan(0);
  });

  it("has no flash step", () => {
    expect(ids(p)).not.toContain(STEP_IDS.flash);
  });

  it("stops at every beat edge, the commit and both gates, ascending", () => {
    expect(planBoundaries(p)).toEqual([420, 700, 760, 860, 1500, 1800]);
  });
});

describe("lights on (night to day)", () => {
  const p = planTransition("night", "day", false);

  it("runs 900 ms: dawn wash, then day appears", () => {
    expect(NIGHT_TO_DAY_MS).toBe(900);
    expect(p.total).toBe(900);
    expect(p.steps).toEqual([
      { id: STEP_IDS.dawnWash, start: 0, end: DAY_COMMIT_AT_MS },
      { id: STEP_IDS.dayAppear, start: DAY_COMMIT_AT_MS, end: 900 },
    ]);
  });

  it("commits at 380, when the wash covers the screen, with both gates there", () => {
    expect(p.commitAt).toBe(380);
    expect(p.gates).toEqual({ art: 380, dom: 380 });
    expect(themeAt(p, 379)).toBe("night");
    expect(themeAt(p, 380)).toBe("day");
    expect(finalTheme(p)).toBe("day");
    expect(planBoundaries(p)).toEqual([380, 900]);
  });
});

describe("reduced motion", () => {
  it("is one 200 ms crossfade committing at its midpoint, both ways", () => {
    for (const [a, b] of [
      ["day", "night"],
      ["night", "day"],
    ] as const) {
      const p = planTransition(a, b, true);
      expect(p.total).toBe(REDUCED_MOTION_MS);
      expect(p.total).toBe(200);
      expect(p.steps).toEqual([{ id: STEP_IDS.crossfade, start: 0, end: 200 }]);
      expect(p.commitAt).toBe(100);
      expect(p.gates).toEqual({ art: 100, dom: 100 });
      expect(finalTheme(p)).toBe(b);
    }
  });
});

describe("no-op", () => {
  it("is empty when from equals to", () => {
    const p = planTransition("day", "day", false);
    expect(p.total).toBe(0);
    expect(p.steps).toEqual([]);
    expect(planBoundaries(p)).toEqual([]);
    expect(themeAt(p, 0)).toBe("day");
    expect(finalTheme(p)).toBe("day");
  });
});
