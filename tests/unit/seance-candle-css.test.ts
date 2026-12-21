/**
 * Candle CSS (app/styles/seance.css): flames move on transform and opacity
 * only, each candle runs on its own seeded timing, only the flame leans,
 * and reduced motion stills everything.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("app/styles/seance.css", "utf8");

function keyframes(name: string): string {
  const m = new RegExp(`@keyframes ${name}\\s*\\{([\\s\\S]*?)\\n\\}`).exec(css);
  expect(m, `@keyframes ${name}`).not.toBeNull();
  return m![1];
}

function propsIn(body: string): string[] {
  return Array.from(body.matchAll(/([a-z-]+)\s*:/g)).map((m) => m[1]);
}

const CANDLE_KEYFRAMES = [
  "cd-ignite",
  "cd-sway",
  "cd-flick",
  "cd-glow",
  "cd-light",
  "cd-flare",
  "cd-gutter",
  "cd-snuff",
  "cd-smoke-fade",
];

describe("candle CSS", () => {
  it.each(CANDLE_KEYFRAMES)("@keyframes %s animates only transform and opacity", (name) => {
    for (const p of propsIn(keyframes(name))) expect(["transform", "opacity"]).toContain(p);
  });

  it("the smoke curl draws with stroke-dashoffset only", () => {
    expect(propsIn(keyframes("cd-smoke-draw"))).toEqual(["stroke-dashoffset", "stroke-dashoffset"]);
  });

  it("uses no blur filters anywhere in the séance styles", () => {
    expect(css).not.toMatch(/(?<!backdrop-)filter\s*:\s*[^;]*blur\(/);
  });

  it("sway and flicker read per-candle durations and phases, so flames never sync", () => {
    expect(css).toMatch(/animation:\s*cd-sway var\(--sway\)[^;]*var\(--sway-d\)[^;]*infinite alternate/);
    expect(css).toMatch(/animation:\s*cd-flick var\(--flick\) linear var\(--flick-d\) infinite/);
  });

  it("only the flame stack leans, from the wick tip", () => {
    expect(css).toMatch(/\.cd\[data-lean="true"\] \.cd-lean\s*\{\s*transform:\s*skewX\(var\(--lean\)\)/);
    expect(css).toMatch(/\.cd-flick\s*\{[^}]*transform-origin:\s*0 0|transform-origin:\s*0 0;[^}]*\}/);
    expect(css).not.toMatch(/\.cd-body[^{]*\{[^}]*skew/);
  });

  it("will-change is set on the flicker layer only", () => {
    const hits = Array.from(css.matchAll(/([^{}]+)\{[^}]*will-change/g)).map((m) => m[1].trim());
    expect(hits).toEqual([".cd-flick"]);
  });

  it("ignition overshoots past full size before settling", () => {
    expect(keyframes("cd-ignite")).toMatch(/scale\(1\.1\d*, 1\.2\d*\)/);
  });

  it("reduced motion stops every animation in the chamber", () => {
    const i = css.indexOf("@media (prefers-reduced-motion: reduce)");
    expect(i).toBeGreaterThan(-1);
    const block = css.slice(i, css.indexOf("@media (max-width: 640px)", i));
    expect(block).toMatch(/\.sc-root \*[\s\S]*animation:\s*none !important/);
    expect(block).toMatch(/\.sc-root \.cd-lean/);
    expect(block).toMatch(/transform:\s*none !important/);
  });
});
