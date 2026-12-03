import { describe, expect, it } from "vitest";
import { compareDayArt, EXPECTED, PENDING_OK, pendingNames } from "../../scripts/check-day-art.mjs";

type Entry = {
  width: number;
  height: number;
  hasAlpha: boolean;
  minAlpha?: number;
  centreMaxAlpha?: number;
} | null;

function cleanReport(): Record<string, Entry> {
  const report: Record<string, Entry> = {};
  for (const [name, size] of Object.entries(EXPECTED as Record<string, { width: number; height: number }>)) {
    report[name] = { width: size.width, height: size.height, hasAlpha: true };
  }
  for (const plate of ["place-ground", "bg-far", "place-sky", "place-gate", "place-crypt", "landing"]) {
    report[plate] = { width: 1536, height: 1024, hasAlpha: false };
  }
  report["fg-frame"] = { width: 1536, height: 1024, hasAlpha: true, centreMaxAlpha: 0 };
  return report;
}

describe("compareDayArt", () => {
  it("returns no problems for a clean report", () => {
    expect(compareDayArt(cleanReport())).toEqual([]);
  });

  it("reports a wrong size, naming the file", () => {
    const report = cleanReport();
    report["mausoleum"] = { width: 100, height: 100, hasAlpha: true };
    const problems = compareDayArt(report);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("mausoleum");
    expect(problems[0]).toContain("440x600");
  });

  it("reports a missing file", () => {
    const report = cleanReport();
    report["bird-perch"] = null;
    const problems = compareDayArt(report);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("bird-perch");
    expect(problems[0]).toContain("missing");
  });

  it("lists the nine viewer files plus the existing day files", () => {
    const names = Object.keys(EXPECTED);
    for (const n of [
      "place-ground", "mg-fence", "mg-fence-tile", "mausoleum", "tomb-arch-fresh", "fg-frame", "bird-perch",
      "bg-far", "place-sky", "place-gate", "place-crypt", "sun", "spirit", "statue", "waking", "keepsake", "landing",
    ]) {
      expect(names).toContain(n);
    }
    expect(names).toHaveLength(17);
    expect((EXPECTED as Record<string, { width: number; height: number }>).landing).toEqual({ width: 1536, height: 1024 });
    // landing is a present file, never pending.
    expect(PENDING_OK as string[]).not.toContain("landing");
    expect((EXPECTED as Record<string, { width: number; height: number }>).sun).toEqual({ width: 512, height: 512 });
  });

  it("treats missing new files as pending, not a problem", () => {
    const report = cleanReport();
    for (const n of PENDING_OK as string[]) report[n] = null;
    expect(compareDayArt(report)).toEqual([]);
    expect(pendingNames(report)).toEqual(PENDING_OK);
  });

  it("still reports a present new file with the wrong size", () => {
    const report = cleanReport();
    report["sun"] = { width: 256, height: 256, hasAlpha: true };
    const problems = compareDayArt(report);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("sun");
    expect(problems[0]).toContain("512x512");
  });

  it("reports a transparent painted plate", () => {
    const report = cleanReport();
    report["place-gate"] = { width: 1536, height: 1024, hasAlpha: true, minAlpha: 0 };
    const problems = compareDayArt(report);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("place-gate");
  });

  it("reports a missing or transparent landing plate", () => {
    const missing = cleanReport();
    missing["landing"] = null;
    expect(compareDayArt(missing)[0]).toContain("landing");
    const transparent = cleanReport();
    transparent["landing"] = { width: 1536, height: 1024, hasAlpha: true, minAlpha: 0 };
    expect(compareDayArt(transparent)[0]).toContain("landing");
  });

  it("reports an opaque fg-frame centre", () => {
    const report = cleanReport();
    report["fg-frame"] = { width: 1536, height: 1024, hasAlpha: true, centreMaxAlpha: 255 };
    const problems = compareDayArt(report);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("fg-frame");
    expect(problems[0]).toContain("centre");
  });

  it("reports an alpha-bearing place-ground with transparent pixels", () => {
    const report = cleanReport();
    report["place-ground"] = { width: 1536, height: 1024, hasAlpha: true, minAlpha: 0 };
    const problems = compareDayArt(report);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("place-ground");
  });
});
