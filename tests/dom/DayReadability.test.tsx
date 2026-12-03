// @vitest-environment jsdom
/**
 * Day readability (task 17.3). Renders every element listed in task 17.2 in
 * day and checks each text element for WCAG AA contrast using colours resolved
 * from the real app/globals.css: @theme tokens, [data-theme="day"] overrides,
 * the day-chrome rules, inline styles and Tailwind colour utilities.
 *
 * Cascade model (a small stand-in for the browser, since jsdom loads no CSS):
 *  - specificity and source order inside globals.css (unlayered);
 *  - Tailwind utilities live in a cascade layer, so any unlayered rule beats
 *    them, except that a layered !important utility (`text-x!`) beats an
 *    unlayered !important rule;
 *  - inline style beats both; var() is resolved up the ancestor chain.
 * Limits: variants (hover:, disabled:, max-[...]:) are skipped, so only the
 * resting state is checked; media queries in globals.css are treated as always
 * on; the page behind the first scene panel is the day haze token.
 *
 * Text needs 4.5:1, or 3:1 when large (>= 24px, or >= 18.66px bold). Every
 * text panel must have a background alpha of at least 0.9.
 * Requirements: 5.6
 */
import { useEffect, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import Header from "@/components/ui/Header";
import Pager from "@/components/scene/Pager";
import Footer, { SceneLegend } from "@/components/scene/Footer";
import PlaceHeading from "@/components/scene/PlaceHeading";
import FilterChips from "@/components/scene/FilterChips";
import ReturnToGate from "@/components/scene/ReturnToGate";
import Plaque from "@/components/ui/Plaque";
import CreatureTag, { type CreatureTagVariant } from "@/components/world/CreatureTag";
import DepthMarker from "@/components/world/DepthMarker";
import DayInfoCard from "@/components/detail/DayInfoCard";
import { ThemeProvider, useTheme } from "@/components/scene/ThemeProvider";
import { contrastRatio, parseHex, type Rgb } from "@/lib/contrast";
import type { Theme } from "@/lib/theme-art";
import type { RepoRow } from "@/lib/repoRow";
import type { Stratum } from "@/lib/world-layout";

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

/** Rules that declare `prop`, indexed once (the stylesheet has thousands of rules). */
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
};

/** Declarations a Tailwind class produces (resting state only). */
function utilityDecls(raw: string): Array<{ prop: string; value: string; important: boolean }> {
  if (/:/.test(raw.replace(/\[[^\]]*\]/g, "[]"))) return []; // variant: hover:, max-[..]:, ...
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
  if ((m = /^text-\[color:(.+)\]$/.exec(cls))) return out("color", m[1].replace(/_/g, " "));
  if ((m = /^text-\[(\d+(?:\.\d+)?)px\]$/.exec(cls))) return out("font-size", `${m[1]}px`);
  if (cls.startsWith("text-") && FONT_SIZES[cls.slice(5)] !== undefined) {
    return out("font-size", `${FONT_SIZES[cls.slice(5)]}px`);
  }
  if ((m = /^text-([a-z][\w-]*?)(?:\/(\d+))?$/.exec(cls)) && TOKEN_NAMES.has(m[1])) {
    return out("color", m[2] ? `alpha(${Number(m[2]) / 100}, var(--color-${m[1]}))` : `var(--color-${m[1]})`);
  }
  if ((m = /^bg-\[(linear-gradient\(.+\))\]$/.exec(cls))) return out("background", m[1].replace(/_/g, " "));
  if (cls === "bg-transparent") return out("background-color", "transparent");
  if ((m = /^bg-([a-z][\w-]*?)(?:\/(\d+))?$/.exec(cls)) && TOKEN_NAMES.has(m[1])) {
    return out(
      "background-color",
      m[2] ? `alpha(${Number(m[2]) / 100}, var(--color-${m[1]}))` : `var(--color-${m[1]})`,
    );
  }
  if (cls === "font-bold") return out("font-weight", "700");
  if (cls === "font-semibold") return out("font-weight", "600");
  return [];
}

/**
 * Highest-priority declaration of any of `props` on this element, or null.
 * Priority: important first; then origin (normal: inline > unlayered > layer;
 * important: layer > unlayered), then specificity, then source order.
 */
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

/** Colour stops a background declaration paints (a gradient has several). */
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

/** Contrast of one text element against everything stacked behind it. */
function measure(el: Element, label: string, fgOverride?: Rgba): Verdict {
  const scope = el.closest('[data-theme="day"]');
  if (!scope) throw new Error(`${label}: not inside a day scope`);
  const page = parseColor(resolveVars("var(--color-night-sky)", scope))!;
  const fg = fgOverride ?? textColor(el);

  const layers: Rgba[][] = [];
  for (let n: Element | null = el; n; n = n.parentElement) {
    const raw = cascade(n, ["background-color", "background"]);
    if (raw !== null) {
      const stops = backgroundStops(raw, n);
      if (stops.some((s) => s.a > 0)) layers.push(stops);
    }
    if (n === scope) break;
  }
  const panelAlpha = layers.length ? Math.min(...layers[0].map((s) => s.a)) : 0;

  let bases: Rgb[] = [{ r: page.r, g: page.g, b: page.b }];
  for (let i = layers.length - 1; i >= 0; i--) {
    bases = layers[i].flatMap((s) => bases.map((b) => over(s, b)));
  }
  const ratios = bases.map((b) => contrastRatio(over(fg, b), b));
  const ratio = Math.min(...ratios);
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
  if (v.ratio < v.required) {
    out.push(`${v.label}: ${v.ratio.toFixed(2)} < ${v.required} (${v.detail})`);
  }
  if (v.panelAlpha < MIN_PANEL_ALPHA) {
    out.push(`${v.label}: panel background alpha ${v.panelAlpha.toFixed(2)} < ${MIN_PANEL_ALPHA}`);
  }
  return out;
}

/** Every visible element in `root` that owns a text node (or is a text input). */
function textElements(root: Element): Element[] {
  const out: Element[] = [];
  const all = [root, ...Array.from(root.querySelectorAll("*"))];
  for (const el of all) {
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
  const text = (el.textContent ?? "").trim().slice(0, 24);
  return `${el.tagName.toLowerCase()}${id ? `[${id}]` : ""} "${text}"`;
}

/** Check every text element under `root`; returns all problems found. */
function checkTree(root: Element, area: string): string[] {
  const els = textElements(root);
  expect(els.length, `${area}: found no text to check`).toBeGreaterThan(0);
  return els.flatMap((el) => problems(measure(el, `${area} > ${describeEl(el)}`)));
}

// ---- Rendering ---------------------------------------------------------------

function SetTheme({ theme, children }: { theme: Theme; children: ReactNode }) {
  const { setTheme } = useTheme();
  useEffect(() => setTheme(theme), [setTheme, theme]);
  return <>{children}</>;
}

function renderDay(children: ReactNode) {
  return render(
    <ThemeProvider>
      <SetTheme theme="day">
        <div data-theme="day" data-testid="day-root">
          {children}
        </div>
      </SetTheme>
    </ThemeProvider>,
  );
}

function q(testId: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!el) throw new Error(`Missing test id ${testId}`);
  return el;
}

const ROWS = [
  { name: "a", state: "ghost", decayLevel: 1 },
  { name: "b", state: "zombie", decayLevel: 0 },
  { name: "c", state: "risen", decayLevel: 0 },
] as never[];

const STRATA: Stratum[] = [
  { id: "high-air", label: "Altitude: high", top: 0, bottom: 100, focal: { fx: 0.5, fy: 0.5 } },
  { id: "mid-sky", label: "Mid sky", top: 100, bottom: 200, focal: { fx: 0.5, fy: 0.5 } },
  { id: "cloud-bank", label: "Cloud bank", top: 200, bottom: 300, focal: { fx: 0.5, fy: 0.5 } },
];

const REPO: RepoRow = {
  name: "weather-app",
  description: "A tiny weather dashboard",
  url: "https://github.com/ann/weather-app",
  homepageUrl: null,
  primaryLanguage: { name: "TypeScript", color: null },
  stargazerCount: 12,
  forkCount: 0,
  openIssueCount: 0,
  topics: [],
  pushedAt: null,
  createdAt: "2020-01-01T00:00:00Z",
  isArchived: false,
  isFork: false,
};

// ---- Tests -------------------------------------------------------------------

describe("day readability: every 17.2 element meets AA on a near-solid panel", { timeout: 60_000 }, () => {
  it("header title, counts, visit input, Visit, Lights, Sound and View as list", () => {
    renderDay(
      <Header
        mode="estate"
        username="octo"
        rows={ROWS as never}
        lightsOn
        onLightsOnChange={() => {}}
        soundOn={false}
        onSoundChange={() => {}}
      />,
    );
    const header = q("scene-header");
    expect(header.querySelector("h1")).not.toBeNull();
    expect(q("view-list-button")).not.toBeNull();
    const found = checkTree(header, "header");
    // The input placeholder is painted by a ::placeholder rule.
    const input = header.querySelector("input")!;
    const ph = PLACEHOLDER_RULES.filter((r) => matches(input, r.selector)).sort(
      (a, b) => a.spec - b.spec || a.order - b.order,
    );
    const phColor = ph.length ? ph[ph.length - 1].decls.get("color")?.value : undefined;
    expect(phColor, "day placeholder colour rule").toBeDefined();
    found.push(...problems(measure(input, "header > input placeholder", parseColor(resolveVars(phColor!, input))!)));
    expect(found).toEqual([]);
  }, 30_000);

  it("place title and subtitle", () => {
    renderDay(<PlaceHeading name="Open Sky" copy="Nine ghosts drift here." />);
    expect(checkTree(q("place-heading"), "place heading")).toEqual([]);
  });

  it("filter chips, including the selected chip, in sky and gate", () => {
    renderDay(
      <>
        <div data-testid="sky-chips">
          <FilterChips place="sky" rows={ROWS} activeFilter="all" onFilterChange={() => {}} />
        </div>
        <div data-testid="sky-chips-fading">
          <FilterChips place="sky" rows={ROWS} activeFilter={"fading" as never} onFilterChange={() => {}} />
        </div>
        <div data-testid="gate-chips">
          <FilterChips place="gate" rows={ROWS} activeFilter={"risen" as never} onFilterChange={() => {}} />
        </div>
      </>,
    );
    const selected = document.querySelectorAll('[data-active="true"]');
    expect(selected.length).toBe(3);
    const found = ["sky-chips", "sky-chips-fading", "gate-chips"].flatMap((id) => checkTree(q(id), id));
    expect(found).toEqual([]);
  });

  it("creature name plaques and state labels (tags and the .plq plaque)", () => {
    const variants: CreatureTagVariant[] = ["grave-marker", "hanging", "lantern", "stake"];
    renderDay(
      <>
        {variants.map((v) => (
          <div key={v} data-testid={`tag-${v}`} style={{ position: "relative" }}>
            <CreatureTag variant={v} name="weather-app" subline="8 months quiet" decayLevel={1} />
          </div>
        ))}
        <div data-testid="plq">
          <Plaque name="weather-app" sub="rotting" />
        </div>
      </>,
    );
    const found = [...variants.map((v) => `tag-${v}`), "plq"].flatMap((id) => checkTree(q(id), id));
    expect(found).toEqual([]);
  });

  it("edge labels such as Cloud bank", () => {
    renderDay(<DepthMarker strata={STRATA} lengthVh={3} current={2} placeName="Open Sky" />);
    expect(q("depth-marker-label").textContent).toBe("Cloud bank");
    expect(checkTree(q("depth-marker-label"), "depth label")).toEqual([]);
  });

  it("Return to the gate and the plot navigation (pager)", () => {
    renderDay(
      <>
        <ReturnToGate onReturn={() => {}} />
        <Pager plotIndex={1} plotCount={3} onPlotChange={() => {}} />
        <Pager plotIndex={0} plotCount={1} onPlotChange={() => {}} />
      </>,
    );
    const found = [
      ...checkTree(q("return-to-gate"), "return to the gate"),
      ...Array.from(document.querySelectorAll('[data-testid="pager"]')).flatMap((p, i) => checkTree(p, `pager ${i}`)),
    ];
    expect(found).toEqual([]);
  });

  it("the place legend and the estate plaque", () => {
    renderDay(
      <>
        <SceneLegend testId="legend" />
        <Footer mode="estate" />
      </>,
    );
    const found = [
      ...checkTree(q("legend"), "legend"),
      ...checkTree(q("scene-footer-plaque"), "footer plaque"),
      ...checkTree(q("scene-footer-legend"), "footer legend"),
    ];
    expect(found).toEqual([]);
  });

  it("the day info card: title, description, language, last tended, stars, hint, buttons", () => {
    // Portalled to document.body with no day ancestor, as in the app.
    render(<DayInfoCard row={REPO} owner="ann" daysQuiet={245} onClose={() => {}} />);
    const card = q("day-info-card");
    expect(card.closest("[data-theme]")?.getAttribute("data-theme")).toBe("day");
    for (const id of ["day-info-language", "day-info-tended", "day-info-stars", "day-info-hint"]) q(id);
    expect(card.querySelector("h2")).not.toBeNull();
    expect(card.querySelector("p")).not.toBeNull();
    const found = checkTree(card, "info card");
    // The close button shows only a multiplication sign; check it explicitly.
    const close = card.querySelector<HTMLElement>(".day-info-close")!;
    expect(close).not.toBeNull();
    found.push(...problems(measure(close, "info card > close button")));
    expect(found).toEqual([]);
  });

  it("the engine flags a translucent panel and low contrast (self-check)", () => {
    renderDay(
      <>
        <p data-testid="bad-alpha" className="bg-night-sky/60 text-scene-fg">
          translucent
        </p>
        <p data-testid="bad-pale" className="day-chrome-plate" style={{ color: "var(--color-candle-400)" }}>
          pale gold
        </p>
      </>,
    );
    expect(problems(measure(q("bad-alpha"), "alpha")).join("\n")).toMatch(/alpha 0\.60 < 0\.9/);
    expect(problems(measure(q("bad-pale"), "pale")).join("\n")).toMatch(/< 4\.5/);
  });
});
