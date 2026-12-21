/**
 * Property test for `wordmarkFor(theme, phase)` (spec day-mode-browser-fixes, Item 7).
 * Fails until task 9.2 adds the function.
 *
 * **Validates: Requirements 2.8, 3.1, 3.2**
 */
import fc from "fast-check";
import { describe, it } from "vitest";
import { expect } from "vitest";

import { SITE_NAME_COPY, wordmarkFor } from "@/lib/day-copy";
import { planTransition } from "@/lib/theme-transition";
import type { Theme } from "@/lib/theme-art";

const NAMES = [SITE_NAME_COPY.day, SITE_NAME_COPY.night];
const theme = fc.constantFrom<Theme>("day", "night");

const phase = fc.oneof(
  fc.constant(null),
  fc
    .record({
      from: theme,
      to: theme,
      reduced: fc.boolean(),
      stage: fc.integer({ min: 0, max: 4000 }),
    })
    .map(({ from, to, reduced, stage }) => ({
      plan: planTransition(from, to, reduced),
      stage,
    })),
);

describe("wordmarkFor properties", () => {
  it("always returns one of the two names", () => {
    fc.assert(
      fc.property(theme, phase, (t, p) => {
        expect(NAMES).toContain(wordmarkFor(t, p));
      }),
      { numRuns: 200 },
    );
  });

  it("night with no transition is always Repo Graveyard; day is Repo Garden", () => {
    expect(wordmarkFor("night", null)).toBe("Repo Graveyard");
    expect(wordmarkFor("day", null)).toBe("Repo Garden");
  });

  it("a no-op plan never changes the name for the theme", () => {
    fc.assert(
      fc.property(theme, fc.integer({ min: 0, max: 4000 }), (t, stage) => {
        const plan = planTransition(t, t, false);
        expect(wordmarkFor(t, { plan, stage })).toBe(wordmarkFor(t, null));
      }),
    );
  });
});
