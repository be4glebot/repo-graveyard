import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { finalTheme, planTransition } from "@/lib/theme-transition";

const theme = fc.constantFrom("day" as const, "night" as const);

describe("theme transition plan properties", () => {
  it("steps are ordered, within [0,total], commit within total, totals fixed", () => {
    fc.assert(
      fc.property(theme, theme, fc.boolean(), (from, to, reduced) => {
        const p = planTransition(from, to, reduced);
        for (let i = 0; i < p.steps.length; i++) {
          const st = p.steps[i];
          expect(st.start).toBeGreaterThanOrEqual(0);
          expect(st.end).toBeGreaterThan(st.start);
          expect(st.end).toBeLessThanOrEqual(p.total);
          if (i > 0) expect(st.start).toBeGreaterThanOrEqual(p.steps[i - 1].start);
        }
        expect(p.commitAt).toBeGreaterThanOrEqual(0);
        expect(p.commitAt).toBeLessThanOrEqual(p.total);
        if (from === to) {
          expect(p.total).toBe(0);
          expect(p.steps).toHaveLength(0);
        } else if (reduced) {
          expect(p.total).toBe(200);
          expect(p.steps).toHaveLength(1);
        } else {
          expect(p.total).toBe(to === "night" ? 3000 : 1200);
        }
      }),
    );
  });

  it("always ends in the target theme", () => {
    fc.assert(
      fc.property(theme, theme, fc.boolean(), (from, to, reduced) => {
        expect(finalTheme(planTransition(from, to, reduced))).toBe(to);
      }),
    );
  });
});
