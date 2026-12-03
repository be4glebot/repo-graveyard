// @vitest-environment jsdom
/**
 * Rendered-element contrast in day. Renders the real Place card and Footer
 * legend/plaque, then resolves each element's text colour and effective
 * background through its ancestors using the real app/globals.css: the @theme
 * tokens, the [data-theme="day"] overrides, the .day-chrome-* and day-ink rules,
 * and inline styles. jsdom does not load the stylesheet, so a small cascade
 * (specificity, !important, inheritance, var()) is applied here.
 * Limitation: Tailwind utility classes are generated, not in globals.css, and
 * none of these elements get their colour from one.
 * Requirements: 2.5, 7.1
 */
import { useEffect, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import Place from "@/components/scene/Place";
import Footer from "@/components/scene/Footer";
import { ThemeProvider, useTheme } from "@/components/scene/ThemeProvider";
import { contrastRatio, parseHex } from "@/lib/contrast";
import type { PlaceId } from "@/lib/estate-view";
import type { Theme } from "@/lib/theme-art";

afterEach(() => cleanup());

// ---- Minimal CSS cascade over the real stylesheet --------------------------

interface Decl {
  value: string;
  important: boolean;
}
interface Rule {
  selector: string;
  spec: number;
  order: number;
  decls: Map<string, Decl>;
}

function parseDecls(body: string): Map<string, Decl> {
  const out = new Map<string, Decl>();
  for (const part of body.split(";")) {
    const i = part.indexOf(":");
    if (i < 0) continue;
    const prop = part.slice(0, i).trim().toLowerCase();
    let value = part.slice(i + 1).trim();
    const important = /!important\s*$/i.test(value);
    value = value.replace(/\s*!important\s*$/i, "").trim();
    if (prop && value) out.set(prop, { value, important });
  }
  return out;
}

function specificity(sel: string): number {
  const ids = (sel.match(/#[\w-]+/g) ?? []).length;
  const attrs = (sel.match(/\[[^\]]*\]/g) ?? []).length;
  const classes = (sel.match(/\.[\w-]+/g) ?? []).length;
  const stripped = sel.replace(/\[[^\]]*\]/g, "").replace(/[#.][\w-]+/g, "");
  const tags = (stripped.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) ?? []).length;
  return ids * 10000 + (attrs + classes) * 100 + tags;
}

function loadRules(): Rule[] {
  const css = fs
    .readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const rules: Rule[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  let order = 0;
  while ((m = re.exec(css))) {
    const head = m[1].slice(m[1].lastIndexOf(";") + 1).trim();
    const decls = parseDecls(m[2]);
    if (head.startsWith("@theme")) {
      rules.push({ selector: ":root", spec: 100, order: order++, decls });
      continue;
    }
    if (head.startsWith("@")) continue;
    for (const raw of head.split(",")) {
      const selector = raw.trim();
      if (!selector || /:hover|:focus|:enabled|:active|::|:is\(|:not\(/.test(selector)) continue;
      rules.push({ selector, spec: specificity(selector), order: order++, decls });
    }
  }
  return rules;
}

const RULES = loadRules();

function matches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector);
  } catch {
    return false;
  }
}

/** Highest-priority declaration of any of `props` on this element, or null. */
function cascade(el: Element, props: string[]): string | null {
  type Cand = { value: string; key: number[] };
  const cands: Cand[] = [];
  for (const rule of RULES) {
    if (!matches(el, rule.selector)) continue;
    for (const p of props) {
      const d = rule.decls.get(p);
      if (d) cands.push({ value: d.value, key: [d.important ? 1 : 0, 0, rule.spec, rule.order] });
    }
  }
  const inline = parseDecls(el.getAttribute("style") ?? "");
  for (const p of props) {
    const d = inline.get(p);
    if (d) cands.push({ value: d.value, key: [d.important ? 1 : 0, 1, 0, 0] });
  }
  if (cands.length === 0) return null;
  cands.sort((a, b) => {
    for (let i = 0; i < 4; i++) if (a.key[i] !== b.key[i]) return a.key[i] - b.key[i];
    return 0;
  });
  return cands[cands.length - 1].value;
}

function resolveVars(value: string, el: Element, depth = 0): string {
  if (depth > 10) throw new Error(`var() loop in ${value}`);
  return value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (_all, name: string, fb?: string) => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      const v = cascade(n, [name]);
      if (v !== null) return resolveVars(v, n, depth + 1);
    }
    if (fb !== undefined) return resolveVars(fb.trim(), el, depth + 1);
    throw new Error(`Unresolved custom property ${name}`);
  });
}

function toHex(value: string): string | null {
  const v = value.trim();
  if (parseHex(v)) return v;
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/.exec(v);
  if (!m) return null;
  if (m[4] !== undefined && parseFloat(m[4]) < 1) return null;
  const h = (s: string) => Number(s).toString(16).padStart(2, "0");
  return `#${h(m[1])}${h(m[2])}${h(m[3])}`;
}

function textColor(el: Element): string {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const raw = cascade(n, ["color"]);
    if (raw === null) continue;
    const v = resolveVars(raw, n);
    if (v === "inherit") continue;
    const hex = toHex(v);
    if (!hex) throw new Error(`Unsupported text colour "${v}" on ${n.tagName}`);
    return hex;
  }
  throw new Error("No text colour found");
}

function backgroundColor(el: Element, fallback: string): string {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const raw = cascade(n, ["background-color", "background"]);
    if (raw === null) continue;
    const hex = toHex(resolveVars(raw, n));
    if (hex) return hex;
  }
  return fallback;
}

// ---- Rendering ---------------------------------------------------------------

function SetTheme({ theme, children }: { theme: Theme; children: ReactNode }) {
  const { setTheme } = useTheme();
  useEffect(() => setTheme(theme), [setTheme, theme]);
  return <>{children}</>;
}

const PLACE_IDS: PlaceId[] = ["sky", "gate", "ground", "crypt"];

function renderDay() {
  return render(
    <ThemeProvider>
      <SetTheme theme="day">
        <div data-theme="day" data-testid="day-root">
          {PLACE_IDS.map((p) => (
            <Place key={p} place={p} rows={[]} onEnter={() => {}} />
          ))}
          <Footer mode="estate" />
        </div>
      </SetTheme>
    </ThemeProvider>,
  );
}

function expectContrast(el: Element, label: string) {
  const root = document.querySelector('[data-testid="day-root"]')!;
  const page = toHex(resolveVars("var(--color-night-sky)", root))!;
  const fg = textColor(el);
  const bg = backgroundColor(el, page);
  const ratio = contrastRatio(fg, bg);
  expect(ratio, `${label}: ${fg} on ${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
}

describe("day contrast of rendered place cards and legend", () => {
  it("place card titles, count lines and links are at least 4.5:1", () => {
    renderDay();
    for (const p of PLACE_IDS) {
      for (const part of ["name", "count", "cta"]) {
        const el = document.querySelector(`[data-testid="estate-place-${p}-${part}"]`);
        expect(el, `${p} ${part}`).not.toBeNull();
        expectContrast(el!, `${p} ${part}`);
      }
    }
  });

  it("place titles and links use the day ink token, not pale gold", () => {
    renderDay();
    const root = document.querySelector('[data-testid="day-root"]')!;
    const ink = toHex(resolveVars("var(--color-day-ink)", root))!;
    for (const p of PLACE_IDS) {
      for (const part of ["name", "cta"]) {
        const el = document.querySelector(`[data-testid="estate-place-${p}-${part}"]`)!;
        expect(textColor(el)).toBe(ink);
      }
    }
  });

  it("no day place card plaque uses a crimson or red token (gate is gold)", () => {
    renderDay();
    for (const p of PLACE_IDS) {
      const plaque = document.querySelector<HTMLElement>(`[data-testid="estate-place-${p}-plaque"]`)!;
      const cta = document.querySelector<HTMLElement>(`[data-testid="estate-place-${p}-cta"]`)!;
      const styles = `${plaque.getAttribute("style")} ${cta.getAttribute("style")}`;
      expect(styles, p).not.toMatch(/crimson|blood|red/i);
    }
    const gate = document.querySelector<HTMLElement>('[data-testid="estate-place-gate-plaque"]')!;
    expect(gate.getAttribute("style")).toContain("--color-day-gold-border");
  });

  it("legend headings, legend states and the estate plaque are at least 4.5:1", () => {
    renderDay();
    const headings = document.querySelectorAll('[data-legend-place] > span');
    expect(headings.length).toBe(PLACE_IDS.length);
    headings.forEach((h, i) => expectContrast(h, `legend heading ${i}`));
    const states = document.querySelectorAll("[data-legend-state]");
    expect(states.length).toBeGreaterThan(0);
    states.forEach((s, i) => expectContrast(s, `legend state ${i}`));
    expectContrast(document.querySelector('[data-testid="scene-footer-plaque"]')!, "plaque");
  }, 30_000);

  it("the engine would catch pale gold: night candle-tan on the day plate fails", () => {
    renderDay();
    const root = document.querySelector('[data-testid="day-root"]')!;
    const pale = toHex(resolveVars("var(--color-candle-400)", document.documentElement))!;
    const plate = toHex(resolveVars("var(--color-night-sky-mid)", root))!;
    expect(contrastRatio(pale, plate)).toBeLessThan(4.5);
  });

  it("globals.css underlines day links on hover and focus-visible", () => {
    const css = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toContain('[data-theme="day"] .place-cue:hover .day-ink-link');
    expect(css).toContain('[data-theme="day"] .place-cue:focus-visible .day-ink-link');
    expect(css).toContain("text-decoration-line: underline");
  });
});
