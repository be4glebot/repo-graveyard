/**
 * Candle arc and candle reactions (lib/seance-ritual.ts): deterministic,
 * bounded, lit centre-out, and each verdict has its own reaction.
 */
import { describe, expect, it } from "vitest";
import {
  CANDLE_STAGGER_MS,
  FIRST_IGNITION_MS,
  REACTION_STAGGER_MS,
  VERDICT_REACTION,
  candleArc,
  candleReaction,
  centreOutOrder,
  reactionDelays,
  roomWarmth,
} from "@/lib/seance-ritual";
import { VERDICT_COPY } from "@/lib/seance-transcript";
import { VERDICTS } from "@/lib/seance-schema";

describe("centreOutOrder", () => {
  it("is a permutation that starts in the middle and alternates outward", () => {
    expect(centreOutOrder(7)).toEqual([3, 4, 2, 5, 1, 6, 0]);
    expect(centreOutOrder(5)).toEqual([2, 3, 1, 4, 0]);
    expect(centreOutOrder(1)).toEqual([0]);
    expect(centreOutOrder(0)).toEqual([]);
  });
});

describe("candleArc", () => {
  it("clamps the count to 3–7", () => {
    expect(candleArc(1, "a")).toHaveLength(3);
    expect(candleArc(5, "a")).toHaveLength(5);
    expect(candleArc(40, "a")).toHaveLength(7);
    expect(candleArc(Number.NaN, "a")).toHaveLength(5);
  });

  it("is symmetric across the centre, with the middle at the front", () => {
    const arc = candleArc(7, "barrow-sync");
    arc.forEach((c, i) => {
      expect(c.x).toBeCloseTo(-arc[arc.length - 1 - i].x, 5);
      expect(c.depth).toBeGreaterThanOrEqual(0);
      expect(c.depth).toBeLessThanOrEqual(1);
    });
    expect(arc[3].x).toBe(0);
    expect(arc[3].depth).toBe(1);
    expect(arc[0].depth).toBeLessThan(arc[2].depth);
  });

  it("lights the centre first, one candle every stagger", () => {
    const arc = candleArc(7, "x");
    const byOrder = [...arc].sort((a, b) => a.igniteOrder - b.igniteOrder);
    expect(byOrder[0].index).toBe(3);
    byOrder.forEach((c, k) => expect(c.igniteAtMs).toBe(FIRST_IGNITION_MS + k * CANDLE_STAGGER_MS));
  });

  it("leans every flame toward the glass, never the wax", () => {
    for (const c of candleArc(7, "lean")) {
      if (c.x < 0) expect(c.leanDeg).toBeLessThan(0);
      else if (c.x > 0) expect(c.leanDeg).toBeGreaterThan(0);
      else expect(c.leanDeg).toBe(0);
      expect(Math.abs(c.leanDeg)).toBeLessThanOrEqual(10);
    }
  });
});

describe("candle reactions", () => {
  it("maps each verdict to its own reaction, in step with VERDICT_COPY", () => {
    expect(VERDICT_REACTION).toEqual({ revive: "flare", finish: "low", seal: "gutter" });
    for (const v of VERDICTS) expect(VERDICT_COPY[v].candles).toBe(VERDICT_REACTION[v]);
  });

  it("holds a verdict's reaction until the react beat", () => {
    for (const v of VERDICTS) {
      expect(candleReaction({ kind: "result", verdict: v }, false)).toBe("none");
      expect(candleReaction({ kind: "result", verdict: v }, true)).toBe(VERDICT_REACTION[v]);
    }
  });

  it("snuffs for silence and burns low for veil and weak, at once", () => {
    expect(candleReaction({ kind: "silent" }, false)).toBe("snuff");
    expect(candleReaction({ kind: "veil" }, false)).toBe("low");
    expect(candleReaction({ kind: "weak" }, false)).toBe("low");
    expect(candleReaction(null, true)).toBe("none");
  });

  it("puts candles out from the edges inward, one by one", () => {
    const d = reactionDelays(7, "gutter");
    expect(d[0]).toBe(0);
    expect(d[6]).toBe(REACTION_STAGGER_MS.gutter);
    expect(Math.max(...d)).toBe(d[3]);
    expect(new Set(d).size).toBe(7);
    expect(reactionDelays(7, "flare")).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it("warms the room with lit candles and cools it as they go out", () => {
    expect(roomWarmth("none", 0)).toBe(0);
    expect(roomWarmth("none", 0.5)).toBe(0.5);
    expect(roomWarmth("none", 3)).toBe(1);
    expect(roomWarmth("none", Number.NaN)).toBe(0);
    expect(roomWarmth("flare", 0)).toBe(1);
    expect(roomWarmth("gutter", 1)).toBeLessThan(roomWarmth("low", 1));
    expect(roomWarmth("snuff", 1)).toBeLessThan(roomWarmth("gutter", 1));
  });
});
