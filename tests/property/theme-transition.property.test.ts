import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  activeSteps,
  finalTheme,
  planBoundaries,
  planTransition,
  themeAt,
} from "@/lib/theme-transition";

const theme = fc.constantFrom("day" as const, "night" as const);

describe("theme transition plan properties", () => {
  it("steps tile [0,total] in order; commit and gates lie inside it", () => {
    fc.assert(
      fc.property(theme, theme, fc.boolean(), (from, to, reduced) => {
        const p = planTransition(from, to, reduced);
        if (from === to) {
          expect(p.total).toBe(0);
          expect(p.steps).toHaveLength(0);
          return;
        }
        expect(p.steps[0].start).toBe(0);
        expect(p.steps.at(-1)?.end).toBe(p.total);
        for (let i = 0; i < p.steps.length; i++) {
          expect(p.steps[i].end).toBeGreaterThan(p.steps[i].start);
          if (i > 0) expect(p.steps[i].start).toBe(p.steps[i - 1].end);
        }
        expect(p.commitAt).toBeGreaterThan(0);
        expect(p.commitAt).toBeLessThan(p.total);
        expect(p.gates.art).toBeLessThanOrEqual(p.commitAt);
        expect(p.gates.dom).toBeGreaterThanOrEqual(p.commitAt);
        expect(p.total).toBe(reduced ? 200 : to === "night" ? 1800 : 900);
      }),
    );
  });

  it("the theme flips exactly once, at commit, and ends in the target", () => {
    fc.assert(
      fc.property(theme, theme, fc.boolean(), fc.nat(3000), (from, to, reduced, t) => {
        const p = planTransition(from, to, reduced);
        expect(finalTheme(p)).toBe(to);
        if (from === to) return;
        expect(themeAt(p, t)).toBe(t >= p.commitAt ? to : from);
      }),
    );
  });

  it("boundaries are ascending, unique, positive and end at total", () => {
    fc.assert(
      fc.property(theme, theme, fc.boolean(), (from, to, reduced) => {
        const p = planTransition(from, to, reduced);
        const b = planBoundaries(p);
        for (let i = 1; i < b.length; i++) expect(b[i]).toBeGreaterThan(b[i - 1]);
        if (p.total > 0) {
          expect(b[0]).toBeGreaterThan(0);
          expect(b.at(-1)).toBe(p.total);
          expect(b).toContain(p.commitAt);
        }
      }),
    );
  });

  it("at most one beat is active at any time", () => {
    fc.assert(
      fc.property(theme, theme, fc.boolean(), fc.nat(2000), (from, to, reduced, t) => {
        expect(activeSteps(planTransition(from, to, reduced), t).length).toBeLessThanOrEqual(1);
      }),
    );
  });
});
