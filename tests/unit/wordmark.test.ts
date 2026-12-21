/**
 * `wordmarkFor(theme, phase)`: without a cutscene it follows the theme; during
 * a Lights cutscene it shows the starting theme's name until the switch point
 * (`plan.commitAt`) and the target's from then on, in both directions.
 */
import { describe, expect, it } from "vitest";

import { LANDING_TAGLINE, SITE_NAME_COPY, wordmarkFor } from "@/lib/day-copy";
import { planBoundaries, planTransition } from "@/lib/theme-transition";

const toNight = planTransition("day", "night", false);
const toDay = planTransition("night", "day", false);

describe("site name copy", () => {
  it("has the exact names and tagline", () => {
    expect(SITE_NAME_COPY).toEqual({ night: "Repo Graveyard", day: "Repo Garden" });
    expect(LANDING_TAGLINE).toBe("Repo Garden by day. Repo Graveyard by night.");
  });
});

describe("wordmarkFor without a cutscene", () => {
  it("follows the theme", () => {
    expect(wordmarkFor("day", null)).toBe("Repo Garden");
    expect(wordmarkFor("night", null)).toBe("Repo Graveyard");
  });

  it("ignores a no-op plan", () => {
    const noop = planTransition("night", "night", false);
    expect(wordmarkFor("night", { plan: noop, stage: 0 })).toBe("Repo Graveyard");
  });
});

describe("wordmarkFor during lights off (day to night)", () => {
  it("keeps Repo Garden through dim, falter and the start of the dark", () => {
    for (const stage of [0, 420, 700, toNight.commitAt - 1]) {
      expect(wordmarkFor("day", { plan: toNight, stage })).toBe("Repo Garden");
    }
  });

  it("flips to Repo Graveyard exactly at the commit (760) and stays", () => {
    expect(toNight.commitAt).toBe(760);
    for (const stage of [760, 860, 1500, 1800]) {
      expect(wordmarkFor("night", { plan: toNight, stage })).toBe("Repo Graveyard");
    }
  });
});

describe("wordmarkFor during lights on (night to day)", () => {
  it("keeps Repo Graveyard while the dawn wash grows", () => {
    for (const stage of [0, toDay.commitAt - 1]) {
      expect(wordmarkFor("night", { plan: toDay, stage })).toBe("Repo Graveyard");
    }
  });

  it("flips to Repo Garden exactly at the commit (380) and stays", () => {
    expect(toDay.commitAt).toBe(380);
    for (const stage of [380, 900]) {
      expect(wordmarkFor("day", { plan: toDay, stage })).toBe("Repo Garden");
    }
  });
});

describe("wordmarkFor under reduced motion", () => {
  it("flips at the crossfade midpoint in both directions", () => {
    for (const [from, to] of [
      ["day", "night"],
      ["night", "day"],
    ] as const) {
      const plan = planTransition(from, to, true);
      expect(wordmarkFor(from, { plan, stage: 0 })).toBe(SITE_NAME_COPY[from]);
      expect(wordmarkFor(to, { plan, stage: plan.commitAt })).toBe(SITE_NAME_COPY[to]);
    }
  });

  it("the name only ever changes at the commit boundary", () => {
    for (const plan of [toNight, toDay]) {
      const stages = [0, ...planBoundaries(plan)];
      const names = stages.map((stage) => wordmarkFor(plan.from, { plan, stage }));
      const flipIndex = names.findIndex((n) => n === SITE_NAME_COPY[plan.target]);
      expect(stages[flipIndex]).toBe(plan.commitAt);
      expect(names.slice(flipIndex).every((n) => n === SITE_NAME_COPY[plan.target])).toBe(true);
    }
  });
});
