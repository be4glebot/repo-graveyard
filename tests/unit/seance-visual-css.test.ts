/**
 * Séance palette: every colour comes from the design tokens or from the
 * séance palette block in app/styles/seance.css, and every palette variable
 * the components paint with is defined there.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("app/styles/seance.css", "utf8");
const tokens = readFileSync("app/styles/tokens.css", "utf8");
const components = readdirSync("components/seance")
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => readFileSync(`components/seance/${f}`, "utf8"))
  .join("\n");

const paletteStart = css.indexOf(":root {");
const paletteEnd = css.indexOf("}", paletteStart);
const palette = css.slice(paletteStart, paletteEnd);
const defined = new Set([
  ...Array.from(palette.matchAll(/(--sx-[a-z0-9-]+)\s*:/g)).map((m) => m[1]),
  ...Array.from(tokens.matchAll(/(--color-[a-z0-9-]+)\s*:/g)).map((m) => m[1]),
]);

describe("séance palette", () => {
  it("defines the SVG paint palette in one :root block", () => {
    expect(paletteStart).toBeGreaterThan(-1);
    expect(palette).toMatch(/--sx-flame:/);
    expect(palette).toMatch(/--sx-wax-highlight:/);
  });

  it("every colour variable the séance components paint with is defined", () => {
    const used = new Set(Array.from(components.matchAll(/var\((--(?:sx|color)-[a-z0-9-]+)\)/g)).map((m) => m[1]));
    expect(used.size).toBeGreaterThan(10);
    for (const v of used) expect(defined.has(v), v).toBe(true);
  });

  it("every --color- token the stylesheet uses exists in tokens.css", () => {
    for (const m of css.matchAll(/var\((--color-[a-z0-9-]+)\)/g)) expect(defined.has(m[1]), m[1]).toBe(true);
  });

  it("uses no navy and no cyan glow (spectral is reserved for ghosts)", () => {
    expect(css).not.toMatch(/night-(800|900|950|sky)|ghost-300|risen-cyan/);
    const spectral = Array.from(css.matchAll(/159,\s*199,\s*216/g));
    // Only the cold (ghost/risen) variants use the spectral tint.
    for (const m of spectral) {
      const before = css.slice(Math.max(0, css.lastIndexOf("}", m.index!) + 1), m.index!);
      expect(before).toMatch(/data-tone="cold"/);
    }
  });

  it("the verdict colours map to tokens: revive candle, rest bone, seal blood", () => {
    expect(css).toMatch(/\.sr-verdict\[data-tone="candle"\]\s*\{\s*--verdict:\s*var\(--color-candle\)/);
    expect(css).toMatch(/\.sr-verdict\[data-tone="bone"\]\s*\{\s*--verdict:\s*var\(--color-bone\)/);
    expect(css).toMatch(/\.sr-verdict\[data-tone="blood"\]\s*\{\s*--verdict:\s*var\(--color-blood-hover\)/);
  });

  it("room warmth follows the share of lit candles", () => {
    expect(css).toMatch(/\.sc-warmth\s*\{[^}]*opacity:\s*var\(--lit/);
    expect(css).toMatch(/\.sg-warm\s*\{[^}]*opacity:\s*var\(--lit/);
  });
});
