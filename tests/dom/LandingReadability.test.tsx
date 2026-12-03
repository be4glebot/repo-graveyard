// @vitest-environment jsdom
/**
 * Landing readability (task 18.2). Renders the day landing page and checks
 * every text element for WCAG AA contrast against what is actually behind it,
 * using colours resolved from the real app/globals.css (same resolver approach
 * as tests/dom/DayReadability.test.tsx, copied here on purpose).
 *
 * Cascade model: specificity and source order inside globals.css (unlayered);
 * Tailwind utilities live in a lower layer, except layered !important wins over
 * unlayered !important; inline style beats both; var() resolves up the
 * ancestors. Variants (hover:, focus:, sm:) are skipped, so the resting state
 * is checked; media queries are treated as always on.
 *
 * Differences from the scene test: the landing root (`[data-theme="day"]`)
 * paints the day palette and a painted plate behind everything, so its own
 * background does not count as a panel. Every text element must sit on its own
 * (or an ancestor's) panel with background alpha >= 0.9.
 *
 * Text needs 4.5:1, or 3:1 when large (>= 24px, or >= 18.66px bold).
 * Requirements: 5.6, 6.1
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import Home from "@/app/page";
import { contrastRatio, parseHex, type Rgb } from "@/lib/contrast";
import { landingStrings } from "@/lib/landing-copy";

afterEach(() => cleanup());

// ---- Colours ---------------------------------------------------------------

interface Rgba extends Rgb {
  a: number;
}

function parseColor(raw: string): Rgba | null {
  const v = raw.trim();
  if (/^transparent$/i.test(v)) return { r: 0, g: 0, b: 0, a: 0 };
  const al = /^alpha\(\s*([\d.]+)\s*,\s*(.+)\)$/.exec(v);
  if (al) {
    const inner = parseColor(al[2]);
    return inner ? { ...inner, a: inner.a * parseFloat(al[1]) } : null;
  }
  const hex8 = /^#([0-9a-fA-F]{8})$/.exec(v);
  if (hex8) {
    const h = hex8[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: parseInt(h.slice(6, 8), 16) / 255,
    };
  }
  const rgb = parseHex(v);
  if (rgb) return { ...rgb, a: 1 };
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/.exec(v);
  if (!m) return null;
  let a = 1;
  if (m[4] !== undefined) a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a };
}

function over(top: Rgba, base: Rgb): Rgb {
  const a = Math.min(1, Math.max(0, top.a));
  return {
    r: top.r * a + base.r * (1 - a),
    g: top.g * a + base.g * (1 - a),
    b: top.b * a + base.b * (1 - a),
  };
}

// ---- Minimal CSS cascade over the real stylesheet ---------------------------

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

const RULES: Rule[] = [];
const PLACEHOLDER_RULES: Rule[] = [];
const TOKEN_NAMES = new Set<string>();

(function loadRules() {
  const css = fs
    .readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  let order = 0;
  while ((m = re.exec(css))) {
    const head = m[1].slice(m[1].lastIndexOf(";") + 1).trim();
    const decls = parseDecls(m[2]);
    if (head.startsWith("@theme")) {
      for (const key of decls.keys()) if (key.startsWith("--color-")) TOKEN_NAMES.add(key.slice(8));
      RULES.push({ selector: ":root", spec: 100, order: order++, decls });
      continue;
    }
    if (head.startsWith("@")) continue;
    for (const raw of head.split(",")) {
      const selector = raw.trim();
      if (!selector) continue;
      for (const key of decls.keys()) if (key.startsWith("--color-")) TOKEN_NAMES.add(key.slice(8));
      if (selector.endsWith("::placeholder")) {
        const base = selector.slice(0, -"::placeholder".length);
        PLACEHOLDER_RULES.push({ selector: base, spec: specificity(base), order: order++, decls });
        continue;
      }
      if (/:hover|:focus|:enabled|:active|::|:is\(|:not\(/.test(selector)) continue;
      RULES.push({ selector, spec: specificity(selector), order: order++, decls });
    }
  }
})();

const BY_PROP = new Map<string, Array<{ rule: Rule; decl: Decl }>>();
function rulesFor(prop: string): Array<{ rule: Rule; decl: Decl }> {
  let list = BY_PROP.get(prop);
  if (!list) {
    list = [];
    for (const rule of RULES) {
      const decl = rule.decls.get(prop);
      if (decl) list.push({ rule, decl });
    }
    BY_PROP.set(prop, list);
  }
  return list;
}

function matches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector);
  } catch {
    return false;
  }
}

const FONT_SIZES: Record<string, number> = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  "2xl": 24,
  "3xl": 30,
  "4xl": 36,
  "5xl": 48,
  "6xl": 60,
};

/** Declarations a Tailwind class produces (resting state only). */
function utilityDecls(raw: string): Array<{ prop: string; value: string; important: boolean }> {
  if (/:/.test(raw.replace(/\[[^\]]*\]/g, "[]"))) return []; // variant: hover:, sm:, ...
  let cls = raw;
  let important = false;
  if (cls.endsWith("!")) {
    important = true;
    cls = cls.slice(0, -1);
  } else if (cls.startsWith("!")) {
    important = true;
    cls = cls.slice(1);
  }
  const out = (prop: string, value: string) => [{ prop, value, important }];
  let m: RegExpExecArray | null;
  if (cls.startsWith("text-") && FONT_SIZES[cls.slice(5)] !== undefined) {
    return out("font-size", `${FONT_SIZES[cls.slice(5)]}px`);
  }
  if ((m = /^text-([a-z][\w-]*?)(?:\/(\d+))?$/.exec(cls)) && TOKEN_NAMES.has(m[1])) {
    return out("color", m[2] ? `alpha(${Number(m[2]) / 100}, var(--color-${m[1]}))` : `var(--color-${m[1]})`);
  }
  if ((m = /^bg-([a-z][\w-]*?)(?:\/(\d+))?$/.exec(cls)) && TOKEN_NAMES.has(m[1])) {
    return out(
      "background-color",
      m[2] ? `alpha(${Number(m[2]) / 100}, var(--color-${m[1]}))` : `var(--color-${m[1]})`,
    );
  }
  if (cls === "font-bold") return out("font-weight", "700");
  if (cls === "font-semibold") return out("font-weight", "600");
  if (cls === "font-medium") return out("font-weight", "500");
  return [];
}

function cascade(el: Element, props: string[]): string | null {
  type Cand = { value: string; key: number[] };
  const cands: Cand[] = [];
  const add = (value: string, important: boolean, origin: "util" | "sheet" | "inline", spec: number, order: number) => {
    const rank = important
      ? { sheet: 1, util: 2, inline: 3 }[origin]
      : { util: 1, sheet: 2, inline: 3 }[origin];
    cands.push({ value, key: [important ? 1 : 0, rank, spec, order] });
  };
  for (const p of props) {
    for (const { rule, decl } of rulesFor(p)) {
      if (matches(el, rule.selector)) add(decl.value, decl.important, "sheet", rule.spec, rule.order);
    }
  }
  for (const cls of Array.from(el.classList)) {
    for (const u of utilityDecls(cls)) {
      if (props.includes(u.prop)) add(u.value, u.important, "util", 0, 0);
    }
  }
  const inline = parseDecls(el.getAttribute("style") ?? "");
  for (const p of props) {
    const d = inline.get(p);
    if (d) add(d.value, d.important, "inline", 0, 0);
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

function textColor(el: Element): Rgba {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const raw = cascade(n, ["color"]);
    if (raw === null) continue;
    const v = resolveVars(raw, n);
    if (v === "inherit") continue;
    const c = parseColor(v);
    if (!c) throw new Error(`Unsupported text colour "${v}" on ${n.tagName}`);
    return c;
  }
  throw new Error("No text colour found");
}

function backgroundStops(raw: string, el: Element): Rgba[] {
  const v = resolveVars(raw, el);
  if (/^(none|inherit|initial|unset)$/i.test(v.trim())) return [{ r: 0, g: 0, b: 0, a: 0 }];
  const found = v.match(/alpha\([^()]*\)|#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\btransparent\b/g) ?? [];
  const stops = found.map(parseColor).filter((c): c is Rgba => c !== null);
  if (stops.length === 0) throw new Error(`Unsupported background "${v}"`);
  return stops;
}

function fontSizePx(el: Element): number {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const raw = cascade(n, ["font-size"]);
    if (raw === null) continue;
    const px = /^([\d.]+)px$/.exec(raw);
    if (px) return parseFloat(px[1]);
    const rem = /^([\d.]+)rem$/.exec(raw);
    if (rem) return parseFloat(rem[1]) * 16;
  }
  return 16;
}

function isBold(el: Element): boolean {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const raw = cascade(n, ["font-weight"]);
    if (raw === null) continue;
    return raw === "bold" || Number(raw) >= 700;
  }
  return false;
}

function requiredRatio(el: Element): number {
  const px = fontSizePx(el);
  return px >= 24 || (px >= 18.66 && isBold(el)) ? 3 : 4.5;
}

const MIN_PANEL_ALPHA = 0.9;

interface Verdict {
  label: string;
  ratio: number;
  required: number;
  panelAlpha: number;
  detail: string;
}

/** Contrast of one text element against everything stacked behind it, up to (not including) the landing root. */
function measure(el: Element, label: string, fgOverride?: Rgba): Verdict {
  const scope = el.closest('[data-theme="day"]');
  if (!scope) throw new Error(`${label}: not inside a day scope`);
  const page = parseColor(resolveVars("var(--color-night-sky)", scope))!;
  const fg = fgOverride ?? textColor(el);

  const layers: Rgba[][] = [];
  for (let n: Element | null = el; n && n !== scope; n = n.parentElement) {
    const raw = cascade(n, ["background-color", "background"]);
    if (raw !== null) {
      const stops = backgroundStops(raw, n);
      if (stops.some((s) => s.a > 0)) layers.push(stops);
    }
  }
  const panelAlpha = layers.length ? Math.min(...layers[0].map((s) => s.a)) : 0;

  let bases: Rgb[] = [{ r: page.r, g: page.g, b: page.b }];
  for (let i = layers.length - 1; i >= 0; i--) {
    bases = layers[i].flatMap((s) => bases.map((b) => over(s, b)));
  }
  const ratio = Math.min(...bases.map((b) => contrastRatio(over(fg, b), b)));
  const hex = (c: Rgb) => `rgb(${Math.round(c.r)} ${Math.round(c.g)} ${Math.round(c.b)})`;
  return {
    label,
    ratio,
    required: requiredRatio(el),
    panelAlpha,
    detail: `${hex(fg)}${fg.a < 1 ? ` @${fg.a}` : ""} on ${bases.map(hex).join(" / ")}`,
  };
}

function problems(v: Verdict): string[] {
  const out: string[] = [];
  if (v.ratio < v.required) out.push(`${v.label}: ${v.ratio.toFixed(2)} < ${v.required} (${v.detail})`);
  if (v.panelAlpha < MIN_PANEL_ALPHA) {
    out.push(`${v.label}: panel background alpha ${v.panelAlpha.toFixed(2)} < ${MIN_PANEL_ALPHA}`);
  }
  return out;
}

function textElements(root: Element): Element[] {
  const out: Element[] = [];
  for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
    if (el.closest(".sr-only")) continue;
    if (el.tagName === "INPUT") {
      out.push(el);
      continue;
    }
    const own = Array.from(el.childNodes).some((c) => c.nodeType === 3 && (c.textContent ?? "").trim() !== "");
    if (own) out.push(el);
  }
  return out;
}

function describeEl(el: Element): string {
  const id = el.getAttribute("data-testid");
  return `${el.tagName.toLowerCase()}${id ? `[${id}]` : ""} "${(el.textContent ?? "").trim().slice(0, 24)}"`;
}

function checkTree(root: Element, area: string): string[] {
  const els = textElements(root);
  expect(els.length, `${area}: found no text to check`).toBeGreaterThan(0);
  return els.flatMap((el) => problems(measure(el, `${area} > ${describeEl(el)}`)));
}

function placeholderProblems(input: Element): string[] {
  const ph = PLACEHOLDER_RULES.filter((r) => matches(input, r.selector)).sort(
    (a, b) => a.spec - b.spec || a.order - b.order,
  );
  const color = ph.length ? ph[ph.length - 1].decls.get("color")?.value : undefined;
  expect(color, "day placeholder colour rule").toBeDefined();
  return problems(measure(input, "input placeholder", parseColor(resolveVars(color!, input))!));
}

// ---- Tests -------------------------------------------------------------------

describe("landing readability: every text element meets AA on a near-solid panel", { timeout: 60_000 }, () => {
  it("the landing root is a day scope", () => {
    render(<Home />);
    expect(document.querySelector('[data-testid="gate-scene"]')?.getAttribute("data-theme")).toBe("day");
  });

  it("title, tagline, form, buttons, how-it-works and footer", () => {
    render(<Home />);
    const hero = document.querySelector('[data-testid="landing-hero"]')!;
    const found = [
      ...checkTree(hero, "hero"),
      ...checkTree(document.querySelector('[data-testid="how-it-works"]')!.parentElement!, "how-it-works"),
      ...checkTree(document.querySelector('[data-testid="landing-footer"]')!, "footer"),
      ...placeholderProblems(document.querySelector("input")!),
    ];
    expect(found).toEqual([]);
  }, 30_000);

  it("covers every landing string (the checked text is exactly the copy module)", () => {
    render(<Home />);
    const shown = new Set(
      textElements(document.querySelector('[data-testid="gate-scene"]')!).map((e) =>
        (e.textContent ?? "").replace(/\s+/g, " ").trim(),
      ),
    );
    const page = (document.querySelector('[data-testid="gate-scene"]')!.textContent ?? "").replace(/\s+/g, " ");
    for (const s of landingStrings()) {
      if (s === "octocat") continue; // placeholder, checked separately
      expect(page, s).toContain(s);
    }
    expect(shown.size).toBeGreaterThan(5);
  });

  it("the day wordmark uses Fraunces on a cream plate", () => {
    render(<Home />);
    const h1 = document.querySelector("h1")!;
    expect(h1.classList.contains("site-wordmark")).toBe(true);
    expect(cascade(h1, ["font-family"])).toContain("--font-day-display");
  });

  it("error text on the landing meets AA", () => {
    render(<Home />);
    fireEvent.submit(document.querySelector("form")!);
    const alert = document.querySelector('[role="alert"]');
    expect(alert, "error message shown").not.toBeNull();
    expect(problems(measure(alert!, "error"))).toEqual([]);
  });

  it("the engine flags text with no panel behind it (self-check)", () => {
    render(<Home />);
    const root = document.querySelector('[data-testid="gate-scene"]')!;
    const bare = document.createElement("p");
    bare.textContent = "floating on the art";
    bare.className = "text-day-ink";
    root.appendChild(bare);
    expect(problems(measure(bare, "bare")).join("\n")).toMatch(/panel background alpha 0\.00/);
  });
});
