/**
 * Property tests for lib/seance-decay.ts
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  DECAY_PROFILES,
  selectDecayProfile,
  flickerFor,
  type DecayProfileId,
} from "../../lib/seance-decay";
import { CANDLE_STAGGER_MS, FIRST_IGNITION_MS, candleArc } from "../../lib/seance-ritual";

const STATES = ["ghost", "risen", "zombie", "tombstone", "coffin"] as const;

const stateArb = fc.oneof(
  fc.constantFrom<unknown>(...STATES),
  fc.constantFrom<unknown>(undefined, null),
  fc.string(),
  fc.integer(),
  fc.double({ noNaN: false }),
  fc.boolean(),
);

const decayArb = fc.oneof(
  fc.integer(),
  fc.integer({ min: -3, max: 6 }),
  fc.double({ noNaN: false }),
  fc.constantFrom<unknown>(
    NaN,
    Infinity,
    -Infinity,
    null,
    undefined,
    "1",
    {},
  ),
);

const PROFILE_IDS = Object.keys(DECAY_PROFILES) as DecayProfileId[];

describe("seance-decay properties", () => {
  // Feature: the-seance, Property 14: Decay profile selection is total and deterministic
  // **Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 20.19**
  it("selection is total, deterministic and follows the mapping", () => {
    expect(PROFILE_IDS).toHaveLength(6);

    fc.assert(
      fc.property(stateArb, decayArb, (state, decay) => {
        const a = selectDecayProfile(state, decay);
        const b = selectDecayProfile(state, decay);

        // total: exactly one profile from the fixed set
        expect(PROFILE_IDS.filter((id) => DECAY_PROFILES[id] === a)).toHaveLength(1);
        // deterministic
        expect(b).toBe(a);

        switch (state) {
          case "risen":
            expect(a.id).toBe("risen-cyan");
            break;
          case "zombie":
            expect(a.id).toBe("zombie-rough");
            break;
          case "tombstone":
          case "coffin":
            expect(a.id).toBe("cold-still");
            break;
          case "ghost":
            if (decay === 0) expect(a.id).toBe("ghost-steady");
            else if (decay === 1) expect(a.id).toBe("ghost-fading");
            else if (decay === 2 || decay === 3) expect(a.id).toBe("ghost-jitter");
            break;
          default:
            expect(a.id).toBe("ghost-steady");
        }
      }),
      { numRuns: 200 },
    );
  });

  // Feature: the-seance, Property 16: Flicker is seeded and bounded
  // **Validates: Requirements 11.7**
  it("flicker is deterministic and bounded", () => {
    fc.assert(
      fc.property(
        fc.string(),
        fc.integer({ min: 0, max: 1000 }),
        fc.integer({ min: 1, max: 500 }),
        (repo, lineIndex, lineLength) => {
          const a = flickerFor(repo, lineIndex, lineLength);
          const b = flickerFor(repo, lineIndex, lineLength);
          expect(b).toEqual(a);
          if (a !== null) {
            expect(Number.isInteger(a.letterIndex)).toBe(true);
            expect(a.letterIndex).toBeGreaterThanOrEqual(0);
            expect(a.letterIndex).toBeLessThan(lineLength);
            expect(a.durationMs).toBeGreaterThan(0);
            expect(a.durationMs).toBeLessThanOrEqual(150);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: the-seance, Property 17: Candle arc stays within bounds
  it("candle arc stays within bounds and is deterministic", () => {
    fc.assert(
      fc.property(fc.string(), fc.integer({ min: -5, max: 20 }), (seed, count) => {
        const arc = candleArc(count, seed);
        expect(candleArc(count, seed)).toEqual(arc);
        expect(arc.length).toBeGreaterThanOrEqual(3);
        expect(arc.length).toBeLessThanOrEqual(7);
        const orders = arc.map((c) => c.igniteOrder).sort((a, b) => a - b);
        expect(orders).toEqual(arc.map((_, i) => i));
        for (const c of arc) {
          expect(c.x).toBeGreaterThanOrEqual(-1);
          expect(c.x).toBeLessThanOrEqual(1);
          expect(c.waxHeight).toBeGreaterThanOrEqual(56);
          expect(c.waxHeight).toBeLessThanOrEqual(82);
          expect(c.swayS).toBeGreaterThanOrEqual(2.8);
          expect(c.swayS).toBeLessThanOrEqual(4.6);
          expect(c.flickS).toBeGreaterThanOrEqual(0.9);
          expect(c.flickS).toBeLessThanOrEqual(1.5);
          expect(c.swayDelayS).toBeLessThanOrEqual(0);
          expect(c.flickDelayS).toBeLessThanOrEqual(0);
          expect(c.igniteAtMs).toBe(FIRST_IGNITION_MS + c.igniteOrder * CANDLE_STAGGER_MS);
          expect(c.drips.length).toBeGreaterThanOrEqual(2);
          expect(c.drips.length).toBeLessThanOrEqual(3);
          for (const d of c.drips) {
            expect(Math.abs(d.x)).toBeLessThanOrEqual(9);
            expect(d.length).toBeGreaterThanOrEqual(7);
            expect(d.length).toBeLessThanOrEqual(24);
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});
