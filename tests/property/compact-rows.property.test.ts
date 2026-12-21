/**
 * final-polish-day-mobile, Item 3: adaptive compact rows per plot.
 *
 * `compactRowsFor` picks the largest row count (COMPACT_SLOT_ROWS down to 1)
 * whose sprite, with the plaque below it, stays at least
 * COMPACT_CREATURE_MIN_PX. A tall phone keeps 4 rows; a short one uses fewer.
 */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  COMPACT_CHROME_FALLBACK_PX,
  COMPACT_CREATURE_MIN_PX,
  COMPACT_SLOT_ROWS,
  DEPTH_ROWS,
  PLOT_SIZE,
  SCENE_EDGE_MARGIN_PX,
  compactColumns,
  compactPagingBandHeightPx,
  compactPlotSize,
  compactRowsFor,
  compactSpriteForRows,
  compactStackLayout,
  layoutCompactChrome,
  rectsIntersect,
  scatterLayout,
  stageBand,
} from "@/lib/estate-view";
import type { Theme } from "@/lib/theme-art";

const THEMES: Theme[] = ["night", "day"];

function chromeFor(theme: Theme, w: number, h: number) {
  const heights =
    theme === "day"
      ? { ...COMPACT_CHROME_FALLBACK_PX, chips: 0 }
      : COMPACT_CHROME_FALLBACK_PX;
  return layoutCompactChrome(w, h, heights);
}

describe("compactRowsFor", () => {
  it("never exceeds COMPACT_SLOT_ROWS and is at least 1", () => {
    fc.assert(
      fc.property(fc.double({ min: -50, max: 3000, noNaN: true }), fc.integer({ min: 2, max: 4 }), (band, cols) => {
        const rows = compactRowsFor(band, cols);
        expect(rows).toBeGreaterThanOrEqual(1);
        expect(rows).toBeLessThanOrEqual(COMPACT_SLOT_ROWS);
      }),
      { numRuns: 300 },
    );
  });

  it("keeps the sprite at least COMPACT_CREATURE_MIN_PX whenever rows > 1", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 3000, noNaN: true }), fc.integer({ min: 2, max: 4 }), (band, cols) => {
        const rows = compactRowsFor(band, cols);
        if (rows > 1) {
          expect(compactSpriteForRows(band, rows)).toBeGreaterThanOrEqual(COMPACT_CREATURE_MIN_PX);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("is the largest feasible row count", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 3000, noNaN: true }), fc.integer({ min: 2, max: 4 }), (band, cols) => {
        const rows = compactRowsFor(band, cols);
        const cap = Math.min(COMPACT_SLOT_ROWS, Math.ceil(PLOT_SIZE / cols));
        if (rows < cap) {
          expect(compactSpriteForRows(band, rows + 1)).toBeLessThan(COMPACT_CREATURE_MIN_PX);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("is non-decreasing in band height", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 3000, noNaN: true }),
        fc.double({ min: 0, max: 500, noNaN: true }),
        fc.integer({ min: 2, max: 4 }),
        (band, extra, cols) => {
          expect(compactRowsFor(band + extra, cols)).toBeGreaterThanOrEqual(compactRowsFor(band, cols));
        },
      ),
      { numRuns: 300 },
    );
  });

  it("is total for non-finite input", () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expect(() => compactRowsFor(bad, 2)).not.toThrow();
      expect(() => compactRowsFor(500, bad)).not.toThrow();
    }
  });

  it("gives 4 rows at 375x812 in both themes", () => {
    for (const theme of THEMES) {
      const band = compactPagingBandHeightPx(812, theme);
      expect(compactRowsFor(band, compactColumns(375))).toBe(4);
      expect(compactPlotSize(375, 812, theme)).toBe(8);
    }
  });

  it("uses fewer rows at 375x667 and the plot count grows", () => {
    for (const theme of THEMES) {
      const rows = compactRowsFor(compactPagingBandHeightPx(667, theme), compactColumns(375));
      expect(rows).toBeLessThan(4);
      expect(compactPlotSize(375, 667, theme)).toBeLessThan(compactPlotSize(375, 812, theme));
    }
  });

  it("without a height the maximum applies (legacy paging)", () => {
    expect(compactPlotSize(375)).toBe(8);
    expect(compactPlotSize(767)).toBe(12);
  });
});

describe("containment at the adaptive page size (widths 320-767, heights 667-1024)", () => {
  it("every creature and plaque stays inside the band and margins, with plaques clear of sprites", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...THEMES),
        fc.integer({ min: 320, max: 767 }),
        fc.integer({ min: 667, max: 1024 }),
        fc.constantFrom("sky", "gate", "ground", "crypt" as const),
        (theme, w, h, place) => {
          const n = compactPlotSize(w, h, theme);
          const names = Array.from({ length: n }, (_, i) => `${place}-${i}`);
          const placements = scatterLayout(names, DEPTH_ROWS, place, place);
          const chrome = chromeFor(theme, w, h);
          const band = stageBand(h, chrome.chips.bottom, chrome.bottomBar.top);
          const out = compactStackLayout(placements, w, band, h);
          expect(out).toHaveLength(n);
          const EPS = 1e-6;
          for (const r of out) {
            expect(r.creatureHeightPx).toBeGreaterThanOrEqual(
              Math.min(COMPACT_CREATURE_MIN_PX, r.creature.right - r.creature.left) - EPS,
            );
            for (const rect of [r.creature, r.plaque]) {
              expect(rect.top).toBeGreaterThanOrEqual(band.top - EPS);
              expect(rect.bottom).toBeLessThanOrEqual(band.bottom + EPS);
              expect(rect.left).toBeGreaterThanOrEqual(SCENE_EDGE_MARGIN_PX - EPS);
              expect(rect.right).toBeLessThanOrEqual(w - SCENE_EDGE_MARGIN_PX + EPS);
            }
          }
          for (let i = 0; i < out.length; i++) {
            for (let j = 0; j < out.length; j++) {
              const s = out[j].creature;
              const p = out[i].plaque;
              const shrunk = { ...s, left: s.left + EPS, right: s.right - EPS, top: s.top + EPS, bottom: s.bottom - EPS };
              expect(rectsIntersect(p, shrunk)).toBe(false);
            }
          }
        },
      ),
      { numRuns: 300 },
    );
  });
});
