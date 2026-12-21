import { describe, expect, it } from "vitest";
import {
  easeProgress,
  loadingLineIndex,
  showSlowNote,
} from "@/lib/loading-progress";

describe("easeProgress", () => {
  it("is 0 at the start, 0.9 at 20 s and 0 for NaN", () => {
    expect(easeProgress(0)).toBe(0);
    expect(easeProgress(20000)).toBeCloseTo(0.9, 10);
    expect(easeProgress(NaN)).toBe(0);
  });
});

describe("loadingLineIndex", () => {
  it("rotates every 3 s and wraps", () => {
    expect(loadingLineIndex(0, 3)).toBe(0);
    expect(loadingLineIndex(2999, 3)).toBe(0);
    expect(loadingLineIndex(3000, 3)).toBe(1);
    expect(loadingLineIndex(9000, 3)).toBe(0);
  });
  it("returns 0 for an empty list", () => {
    expect(loadingLineIndex(5000, 0)).toBe(0);
  });
});

describe("showSlowNote", () => {
  it("turns on at 8 s", () => {
    expect(showSlowNote(7999)).toBe(false);
    expect(showSlowNote(8000)).toBe(true);
  });
});
