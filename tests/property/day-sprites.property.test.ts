import { describe, it } from "vitest";
import fc from "fast-check";

import { daySprite } from "@/lib/day-sprites";
import type { LifecycleState } from "@/lib/lifecycle";

const STATES: LifecycleState[] = ["ghost", "risen", "zombie", "tombstone", "coffin"];

describe("day sprites: one sprite per state regardless of decay", () => {
  it("every state x decay level maps to exactly one sprite", () => {
    // **Validates: Requirements 3.1, 3.4, 3.6**
    fc.assert(
      fc.property(
        fc.constantFrom(...STATES),
        fc.option(fc.integer({ min: -5, max: 10 }), { nil: null }),
        fc.option(fc.integer({ min: -5, max: 10 }), { nil: null }),
        (state, _decayA, _decayB) => {
          // The mapping takes no decay input, so any two decay levels agree.
          const a = daySprite(state);
          const b = daySprite(state);
          if (a !== b) return false;
          return state === "tombstone"
            ? a === null
            : typeof a === "string" && a.startsWith("/art/day/") && a.endsWith(".webp");
        },
      ),
    );
  });

  it("distinct non-tombstone states never share a sprite", () => {
    // **Validates: Requirements 3.1**
    const sprites = STATES.map(daySprite).filter((s) => s !== null);
    if (new Set(sprites).size !== sprites.length) throw new Error("duplicate sprite");
  });
});
