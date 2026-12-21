import { describe, it } from "vitest";
import fc from "fast-check";
import { easeProgress, loadingLineIndex } from "@/lib/loading-progress";

const anyNumber = fc.oneof(
  fc.double({ noNaN: false }),
  fc.constantFrom(NaN, Infinity, -Infinity, 0, -1),
);

describe("loading progress properties", () => {
  it("easeProgress stays in [0, 0.9] and is never NaN", () => {
    fc.assert(
      fc.property(anyNumber, (ms) => {
        const p = easeProgress(ms);
        return !Number.isNaN(p) && p >= 0 && p <= 0.9 + 1e-12;
      }),
    );
  });

  it("easeProgress is non-decreasing in elapsed time", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.double({ min: 0, max: 1e6, noNaN: true }),
        (a, d) => easeProgress(a + d) >= easeProgress(a),
      ),
    );
  });

  it("loadingLineIndex is always within [0, count - 1]", () => {
    fc.assert(
      fc.property(anyNumber, fc.integer({ min: 1, max: 10 }), (ms, count) => {
        const i = loadingLineIndex(ms, count);
        return Number.isInteger(i) && i >= 0 && i <= count - 1;
      }),
    );
  });
});
