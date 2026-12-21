/**
 * Séance chamber CSS (app/styles/seance.css): stacking above the detail
 * panel, focus rings on chamber controls, reveal transitions on transform and
 * opacity only, and a 200 ms crossfade when the reveal is skipped.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("app/styles/seance.css", "utf8");
const tokens = readFileSync("app/styles/tokens.css", "utf8");
const globals = readFileSync("app/globals.css", "utf8");

function rule(sel: string, src = css): string {
  const re = new RegExp(`(^|\\n|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`);
  const m = re.exec(src);
  expect(m, sel).not.toBeNull();
  return m![2];
}

const zIndex = (sel: string) => Number(/z-index:\s*(\d+)/.exec(rule(sel))?.[1]);

describe("séance chamber CSS", () => {
  it("is imported by the global stylesheet", () => {
    expect(globals).toMatch(/@import\s+["']\.\/styles\/seance\.css["']/);
  });

  it("covers the whole viewport above the detail panel, with the revive dialog above it", () => {
    expect(rule(".sc-root")).toMatch(/position:\s*fixed/);
    expect(rule(".sc-root")).toMatch(/inset:\s*0/);
    const panel = Math.max(
      ...Array.from(readFileSync("components/detail/DetailPanel.tsx", "utf8").matchAll(/z-\[(\d+)\]/g)).map((m) => Number(m[1])),
    );
    expect(zIndex(".sc-root")).toBeGreaterThan(panel);
    expect(zIndex(".rv-root")).toBeGreaterThan(zIndex(".sc-root"));
  });

  it("dims what is behind it with the scrim token", () => {
    expect(rule(".sc-root")).toContain("var(--color-scrim)");
    expect(rule(".sc-root")).toMatch(/backdrop-filter:\s*blur/);
  });

  it("chamber controls get a visible candle focus ring", () => {
    expect(tokens).toMatch(/\.ui-btn:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--color-candle\)/);
    expect(tokens).toMatch(/\.ui-focus:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--color-candle\)/);
    // Every button or link in the chamber uses one of those classes.
    for (const f of readdirSync("components/seance").filter((n) => n.endsWith(".tsx"))) {
      const src = readFileSync(`components/seance/${f}`, "utf8");
      for (const m of src.matchAll(/<(button|a|Link)\b[^>]*className="([^"]*)"/g)) {
        expect(m[2], `${f}: <${m[1]} className="${m[2]}">`).toMatch(/\bui-(btn|focus)\b|rv-code-copy|sr-chip/);
      }
    }
    expect(css).toMatch(/\.rv-code-copy:hover/);
  });

  it("reveal transitions only touch opacity and transform", () => {
    for (const sel of [".sr-phrase", ".sr-fade", ".sr-ex", ".sr-verdict", ".sc-actions", ".sr-verdict-reason"]) {
      const t = /transition:\s*([^;]*);/.exec(rule(sel))?.[1] ?? "";
      expect(t, sel).toBeTruthy();
      const props = t.split(",").map((p) => p.trim().split(/\s+/)[0]);
      for (const p of props) expect(["opacity", "transform"], sel).toContain(p);
    }
  });

  it("the voice reveals phrase by phrase on the out-expo ease", () => {
    expect(rule(".sr-phrase")).toMatch(/transition:\s*opacity 420ms var\(--ease-out-expo\)/);
    expect(css).toMatch(/\.sr-voice\[data-on="true"\] \.sr-phrase\s*\{[^}]*transition-delay:\s*var\(--at/);
  });

  it("skipping the reveal is one 200 ms crossfade with no delays", () => {
    const i = css.indexOf('.sc-stage[data-jump="true"] .sr-phrase');
    expect(i).toBeGreaterThan(-1);
    const block = css.slice(i, css.indexOf("}", i));
    expect(block).toMatch(/transition-duration:\s*200ms !important/);
    expect(block).toMatch(/transition-delay:\s*0ms !important/);
  });

  it("the voice is set in the narrative face, evidence in the fact face, the verdict in the heading face", () => {
    expect(rule(".sr-voice")).toMatch(/font-family:\s*var\(--font-narrative\)/);
    expect(rule(".sr-voice")).toMatch(/font-style:\s*italic/);
    expect(rule(".sr-chip")).toMatch(/font-family:\s*var\(--font-fact\)/);
    expect(rule(".sr-verdict-word")).toMatch(/font-family:\s*var\(--font-heading\)/);
  });

  it("becomes a full-height sheet with stacked actions on phones", () => {
    const i = css.indexOf("@media (max-width: 640px)");
    expect(i).toBeGreaterThan(-1);
    const block = css.slice(i);
    expect(block).toMatch(/\.sc-actions\s*\{[^}]*grid-template-columns/);
    expect(block).toMatch(/\.rv-root\s*\{[^}]*align-items:\s*flex-end/);
  });
});
