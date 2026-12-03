import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DAY_ART, themeArt } from "@/lib/theme-art";

const PUBLIC_DIR = path.resolve(__dirname, "../../public");

/**
 * "Pending art": day files that are mapped (or, for the sun, loaded by
 * Sun.tsx directly) but may not be on disk yet. Components fall back to the
 * DayPalette via onError / the CropLayer probe until the art lands. Entries are
 * exempt from the existence check ONLY while the file is absent; once a file
 * exists it is checked like any other. Remove an entry when its art ships.
 */
const PENDING_DAY_ART: readonly string[] = [
  "/art/day/bg-far.webp",
  "/art/day/place-sky.webp",
  "/art/day/place-gate.webp",
  "/art/day/place-crypt.webp",
  "/art/day/sun.webp", // not in DAY_ART; Sun.tsx requests it via themeArt("day", ...)
];

describe("DAY_ART", () => {
  it("has exactly the ten night asset keys", () => {
    expect(Object.keys(DAY_ART).sort()).toEqual(
      [
        "/art/bg-far.webp",
        "/art/place-sky.webp",
        "/art/place-gate.webp",
        "/art/place-crypt.webp",
        "/art/place-ground.webp",
        "/art/mg-fence.webp",
        "/art/mg-fence-tile.webp",
        "/art/mausoleum.webp",
        "/art/tomb-arch-fresh.webp",
        "/art/fg-frame.webp",
      ].sort(),
    );
  });

  it.each(Object.entries(DAY_ART))("%s -> %s exists under public/ (unless pending)", (_k, v) => {
    if (PENDING_DAY_ART.includes(v)) return;
    expect(fs.existsSync(path.join(PUBLIC_DIR, v))).toBe(true);
  });

  it("pending art entries are either mapped in DAY_ART or the sun", () => {
    const mapped = new Set(Object.values(DAY_ART));
    for (const p of PENDING_DAY_ART) {
      expect(mapped.has(p) || p === "/art/day/sun.webp", p).toBe(true);
    }
  });
});

describe("themeArt fallback", () => {
  it("maps known assets in day", () => {
    for (const [k, v] of Object.entries(DAY_ART)) {
      expect(themeArt("day", k)).toBe(v);
    }
  });

  it("falls back to night for unknown worlds and paths", () => {
    expect(themeArt("day", "/art/place-world-x.webp")).toBe("/art/place-world-x.webp");
    expect(themeArt("day", "/art/../secret.webp")).toBe("/art/../secret.webp");
    expect(themeArt("day", "")).toBe("");
    expect(themeArt("day", "toString")).toBe("toString");
  });

  it("returns the night path unchanged in night", () => {
    expect(themeArt("night", "/art/place-ground.webp")).toBe("/art/place-ground.webp");
  });
});
