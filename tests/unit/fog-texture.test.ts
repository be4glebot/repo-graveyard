/**
 * The procedural fog texture (`lib/fog-texture.ts`). The alpha field is pure,
 * so it is tested directly; the canvas/data-URL step needs a DOM and is only
 * checked for its server behaviour here.
 */
import { describe, expect, it } from "vitest";

import {
  FOG_TEX_H,
  FOG_TEX_W,
  fogAlphaField,
  fogTextureServerSnapshot,
  fogTextureUrl,
} from "@/lib/fog-texture";

const field = fogAlphaField();
const at = (x: number, y: number) => field[y * FOG_TEX_W + x];

describe("fogAlphaField", () => {
  it("is W x H and deterministic", () => {
    expect(field).toHaveLength(FOG_TEX_W * FOG_TEX_H);
    expect(fogAlphaField()).toEqual(field);
  });

  it("is transparent along the top edge, so a band needs no mask", () => {
    for (let x = 0; x < FOG_TEX_W; x++) expect(at(x, 0)).toBe(0);
  });

  it("is clumpy: thin patches and dense banks, never a flat sheet", () => {
    const lower = [...field.slice(Math.floor(FOG_TEX_H * 0.7) * FOG_TEX_W)].sort((a, b) => a - b);
    const q = (p: number) => lower[Math.floor(p * (lower.length - 1))];
    expect(q(0.9) - q(0.1)).toBeGreaterThan(100);
    expect(q(0.05)).toBeLessThan(80);
    expect(q(1)).toBeGreaterThan(200);
  });

  it("wraps horizontally with no seam", () => {
    // The jump across the wrap (column W-1 -> 0) is no bigger than the
    // largest jump between any two neighbouring columns inside the tile.
    let maxInside = 0;
    let maxSeam = 0;
    for (let y = 0; y < FOG_TEX_H; y++) {
      for (let x = 1; x < FOG_TEX_W; x++) {
        maxInside = Math.max(maxInside, Math.abs(at(x, y) - at(x - 1, y)));
      }
      maxSeam = Math.max(maxSeam, Math.abs(at(0, y) - at(FOG_TEX_W - 1, y)));
    }
    expect(maxSeam).toBeLessThanOrEqual(maxInside);
    expect(maxInside).toBeLessThan(40); // soft: no hard edges anywhere
  });

  it("gets denser toward the bottom (vertical envelope)", () => {
    const rowMean = (y: number) => {
      let sum = 0;
      for (let x = 0; x < FOG_TEX_W; x++) sum += at(x, y);
      return sum / FOG_TEX_W;
    };
    expect(rowMean(Math.floor(FOG_TEX_H * 0.15))).toBeLessThan(rowMean(FOG_TEX_H - 1));
  });
});

describe("fogTextureUrl", () => {
  it("returns null without a DOM (server render)", () => {
    expect(fogTextureUrl()).toBeNull();
    expect(fogTextureServerSnapshot()).toBeNull();
  });
});
