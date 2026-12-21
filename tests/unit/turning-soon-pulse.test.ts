import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { PULSE_HZ_MAX, PULSE_HZ_MIN, turningPulseHz, turningPulseSeconds } from "@/lib/turning-pulse";

const css = readFileSync("app/styles/tokens.css", "utf8");

describe("turning-soon pulse rate", () => {
  it("is ~0.6 Hz at 30 days and ~1.4 Hz at 3 days or fewer", () => {
    expect(turningPulseHz(30)).toBeCloseTo(0.6, 5);
    expect(turningPulseHz(3)).toBeCloseTo(1.4, 5);
    expect(turningPulseHz(0)).toBeCloseTo(1.4, 5);
  });

  it("stays within the Hz cap, is monotonic in urgency, and never NaN", () => {
    expect(PULSE_HZ_MAX).toBeLessThanOrEqual(1.5);
    fc.assert(
      fc.property(fc.integer({ min: -5, max: 60 }), fc.integer({ min: -5, max: 60 }), (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        const hz = turningPulseHz(lo);
        expect(hz).toBeGreaterThanOrEqual(PULSE_HZ_MIN);
        expect(hz).toBeLessThanOrEqual(PULSE_HZ_MAX);
        expect(hz).toBeGreaterThanOrEqual(turningPulseHz(hi));
        expect(turningPulseSeconds(lo)).toBeGreaterThanOrEqual(1 / 1.5);
      }),
    );
    expect(Number.isNaN(turningPulseHz(Number.NaN))).toBe(false);
  });

  it("CSS: the ping animates transform and opacity only, and holds still under reduced motion", () => {
    const kf = /@keyframes turning-soon-ping\s*\{([\s\S]*?)\n  \}/.exec(css)?.[1] ?? "";
    expect(kf).toContain("transform");
    expect(kf).toContain("opacity");
    expect(kf).not.toMatch(/box-shadow|filter|width|height/);
    expect(css).toMatch(/\.turning-soon-dot::after\s*\{[^}]*animation:\s*turning-soon-ping var\(--pulse-period/);
    const rm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce) {\n    .turning-soon-dot::after"));
    expect(rm).toMatch(/\.turning-soon-dot::after\s*\{[^}]*animation:\s*none/);
  });
});
