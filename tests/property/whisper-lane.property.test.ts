import fc from "fast-check";
import { describe, it } from "vitest";
import {
  estateChromeRects,
  HUB_MIN_BOARD_H_PX,
  rectsIntersect,
  whisperLane,
} from "@/lib/estate-view";

// Feature: polish-pass-2e, Property 2: Whisper never intersects chrome
// **Validates: Requirements 3.1, 3.2, 3.3**
// Task 15.4 (Requirements 2.6, 9.1): every place card also sits below the header.
describe("Feature: polish-pass-2e, Property 2: Whisper never intersects chrome", () => {
  it("lane clears all place cards, header and legend for any 768-1440 x 600-1200 viewport", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 768, max: 1440 }),
        fc.integer({ min: HUB_MIN_BOARD_H_PX, max: 1600 }),
        (w, h) => {
          const lane = whisperLane(w, h);
          const { placeCards, header, legend } = estateChromeRects(w, h);
          return (
            placeCards.every((c) => !rectsIntersect(lane, c)) &&
            !rectsIntersect(lane, header) &&
            !rectsIntersect(lane, legend)
          );
        },
      ),
      { numRuns: 200 },
    );
  });

  it("every place card top is at least the header height for any board size", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 768, max: 2560 }),
        fc.integer({ min: HUB_MIN_BOARD_H_PX, max: 2000 }),
        (w, h) => {
          const { placeCards, header } = estateChromeRects(w, h);
          return placeCards.every((c) => c.top >= header.bottom);
        },
      ),
      { numRuns: 200 },
    );
  });
});
