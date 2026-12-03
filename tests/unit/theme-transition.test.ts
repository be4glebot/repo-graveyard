import { describe, expect, it } from "vitest";
import {
  activeSteps,
  finalTheme,
  FLASH_AT_MS,
  NIGHT_COMMIT_AT_MS,
  planTransition,
  STEP_IDS,
  themeAt,
} from "@/lib/theme-transition";

describe("planTransition", () => {
  it("day to night takes 3000 ms with flash at 1600 and commit at 2600", () => {
    const p = planTransition("day", "night", false);
    expect(p.total).toBe(3000);
    expect(p.commitAt).toBe(NIGHT_COMMIT_AT_MS);
    expect(p.commitAt).toBe(2600);
    expect(p.steps.find((x) => x.id === STEP_IDS.flash)?.start).toBe(FLASH_AT_MS);
    expect(p.steps.find((x) => x.id === STEP_IDS.fogIn)?.start).toBe(1900);
    expect(p.steps.find((x) => x.id === STEP_IDS.moonRise)?.start).toBe(1900);
    expect(p.steps.find((x) => x.id === STEP_IDS.flicker)?.start).toBe(800);
    expect(finalTheme(p)).toBe("night");
  });

  it("night to day takes 1200 ms and ends in day", () => {
    const p = planTransition("night", "day", false);
    expect(p.total).toBe(1200);
    expect(p.steps.some((x) => x.id === STEP_IDS.flash)).toBe(false);
    expect(finalTheme(p)).toBe("day");
  });

  it("reduced motion is one 200 ms crossfade both ways", () => {
    for (const [a, b] of [["day", "night"], ["night", "day"]] as const) {
      const p = planTransition(a, b, true);
      expect(p.total).toBe(200);
      expect(p.steps).toEqual([{ id: STEP_IDS.crossfade, start: 0, end: 200 }]);
    }
  });

  it("is a no-op when from equals to", () => {
    const p = planTransition("day", "day", false);
    expect(p.total).toBe(0);
    expect(p.steps).toEqual([]);
    expect(finalTheme(p)).toBe("day");
  });

  it("themeAt switches at commit and activeSteps finds the flash", () => {
    const p = planTransition("day", "night", false);
    expect(themeAt(p, 2599)).toBe("day");
    expect(themeAt(p, 2600)).toBe("night");
    expect(activeSteps(p, 1700).map((x) => x.id)).toContain(STEP_IDS.flash);
  });
});
