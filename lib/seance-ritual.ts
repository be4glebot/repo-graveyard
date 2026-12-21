/**
 * Pure, deterministic choreography for the séance chamber.
 *
 * No clock, no DOM, no Math.random: equal seeds give equal plans. The chamber
 * (components/seance/SeanceChamber.tsx) reads these numbers and turns them
 * into timers and CSS custom properties.
 *
 * Timeline (all times in ms):
 *
 *   ritual    0 ─ chamber fades in (360)
 *            360 ─ candles light centre-out, CANDLE_STAGGER_MS apart
 *           1400 ─ smoke lines start cycling (real facts when we have them)
 *   ≥ RITUAL_MIN_MS and the answer is in → reveal
 *
 *   reveal    0 ─ hush: smoke clears, flames lean to the glass, spirit sharpens
 *            HUSH ─ the voice, phrase by phrase
 *   voice end + 400 ─ cause of death
 *          + 600 ─ exhibits (120 ms stagger)
 *   last + 500 ─ candles react (flare / burn low / gutter)
 *          + 600 ─ the verdict word lands; reason 200 ms later
 *          + 700 ─ actions; the result is settled
 */

/* ---- Seeded randomness ---------------------------------------------------- */

/** xmur3 string hash: returns the first 32-bit value. */
export function hashSeed(seed: string): number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** mulberry32 PRNG: floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededRandom(seed: string): () => number {
  return mulberry32(hashSeed(typeof seed === "string" ? seed : ""));
}

const round = (n: number, step = 1): number => {
  const decimals = Math.max(0, Math.ceil(-Math.log10(step)));
  return Number((Math.round(n / step) * step).toFixed(decimals));
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/* ---- Ritual timing -------------------------------------------------------- */

/**
 * Minimum time before the transcript may appear, even on a cache hit: long
 * enough for every candle to light and one smoke line to be read.
 */
export const RITUAL_MIN_MS = 2800;

/** Chamber scrim/portrait fade-in. */
export const CHAMBER_IN_MS = 360;
/** First ignition, from the moment the chamber opens. */
export const FIRST_IGNITION_MS = 360;
/** Gap between ignitions (centre-out). */
export const CANDLE_STAGGER_MS = 260;
/** Smoke lines begin cycling here, and each one holds this long. */
export const SMOKE_START_MS = 1400;
export const SMOKE_LINE_MS = 2200;
/** After this long the candles start burning down (long waits only). */
export const BURN_DOWN_AFTER_MS = 6000;
/** Gust cadence per chamber (a gust ripples across neighbours). */
export const GUST_MIN_MS = 3800;
export const GUST_MAX_MS = 7200;
export const GUST_RIPPLE_MS = 90;

/* ---- Candle arc ----------------------------------------------------------- */

export type DripVariant = 0 | 1 | 2 | 3;

export interface ArcCandle {
  index: number;
  /** Horizontal position, -1 (far left) … 1 (far right). */
  x: number;
  /** 0 = back of the ledge (outer candles), 1 = front (centre). */
  depth: number;
  /** Wax height in SVG units (the wax is 20 units wide). */
  waxHeight: number;
  /** When this candle ignites, from the chamber opening. */
  igniteAtMs: number;
  /** Order of ignition, 0 first (centre). */
  igniteOrder: number;
  /** Flame lean toward the spirit glass, in degrees of skewX. */
  leanDeg: number;
  /** Slow sway period and phase (s). */
  swayS: number;
  swayDelayS: number;
  /** Flicker period and phase (s). */
  flickS: number;
  flickDelayS: number;
  /** Two or three drips down the wax. */
  drips: Array<{ x: number; length: number }>;
}

/** Indices in centre-out order, alternating sides (centre, right, left, …). */
export function centreOutOrder(count: number): number[] {
  const n = Math.max(0, Math.trunc(count));
  if (n === 0) return [];
  const centre = (n - 1) / 2;
  return Array.from({ length: n }, (_, i) => i).sort((a, b) => {
    const da = Math.abs(a - centre);
    const db = Math.abs(b - centre);
    if (da !== db) return da - db;
    return b - a; // right before left at the same distance
  });
}

/** A shallow arc of candles for a repo, deterministic per seed. */
export function candleArc(count: number, seed: string): ArcCandle[] {
  const n = Math.min(7, Math.max(3, Math.trunc(count) || 5));
  const rand = seededRandom(`arc:${seed}:${n}`);
  const order = centreOutOrder(n);
  const centre = (n - 1) / 2;
  const out: ArcCandle[] = [];
  for (let i = 0; i < n; i += 1) {
    const x = centre === 0 ? 0 : (i - centre) / centre;
    const depth = 1 - Math.pow(Math.abs(x), 1.6);
    const igniteOrder = order.indexOf(i);
    const dripCount = 2 + Math.floor(rand() * 2);
    const drips: ArcCandle["drips"] = [];
    for (let d = 0; d < dripCount; d += 1) {
      const side = d % 2 === 0 ? -1 : 1;
      drips.push({
        x: round(side * lerp(3.5, 8.6, rand()), 0.1),
        length: round(lerp(7, 24, rand()), 0.5),
      });
    }
    // Taller in the middle, uneven everywhere.
    const waxHeight = Math.round(lerp(56, 82, 0.35 * depth + 0.65 * rand()));
    out.push({
      index: i,
      x: round(x, 0.001),
      depth: round(depth, 0.001),
      waxHeight,
      igniteAtMs: FIRST_IGNITION_MS + igniteOrder * CANDLE_STAGGER_MS,
      igniteOrder,
      // skewX(θ < 0) moves the tip right, so left candles lean right (toward the glass).
      leanDeg: round(x * lerp(5, 10, Math.abs(x)), 0.1),
      swayS: round(lerp(2.8, 4.6, rand()), 0.01),
      swayDelayS: -round(rand() * 4, 0.01),
      flickS: round(lerp(0.9, 1.5, rand()), 0.01),
      flickDelayS: -round(rand() * 1.5, 0.01),
      drips,
    });
  }
  return out;
}

/** Time at which the last candle is fully lit (ignition takes ~520 ms). */
export function allLitAtMs(count: number): number {
  return FIRST_IGNITION_MS + (Math.max(1, count) - 1) * CANDLE_STAGGER_MS + 520;
}

/** Deterministic gust schedule: the next gap and the candle it starts at. */
export function nextGust(rand: () => number, count: number): { inMs: number; origin: number } {
  return {
    inMs: Math.round(lerp(GUST_MIN_MS, GUST_MAX_MS, rand())),
    origin: Math.floor(rand() * Math.max(1, count)),
  };
}

/* ---- Smoke lines while we wait ------------------------------------------- */

export interface RitualClueFacts {
  lastCommitMessage?: string | null;
  openIssueCount?: number | null;
  pushedAt?: string | null;
  primaryLanguage?: string | null;
}

/** "2 years, 5 months" style span; null when unknown or under a day. */
export function quietSpan(pushedAt: string | null | undefined, now: string | number | Date | undefined): string | null {
  if (!pushedAt || now === undefined) return null;
  const from = Date.parse(pushedAt);
  const to = now instanceof Date ? now.getTime() : typeof now === "number" ? now : Date.parse(now);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return null;
  const days = Math.floor((to - from) / 86_400_000);
  if (days < 1) return null;
  if (days < 45) return `${days} day${days === 1 ? "" : "s"}`;
  const a = new Date(from);
  const b = new Date(to);
  const months =
    (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
    (b.getUTCMonth() - a.getUTCMonth()) -
    (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"}`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const y = `${years} year${years === 1 ? "" : "s"}`;
  return rest === 0 ? y : `${y}, ${rest} month${rest === 1 ? "" : "s"}`;
}

function clip(s: string, max: number): string {
  const one = s.split("\n", 1)[0].replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one;
}

/**
 * Lines that drift through the smoke while the spirit gathers. Real facts
 * first (honest progress), then ritual lines so the cycle never runs dry.
 */
export function ritualLines(
  repo: string,
  facts?: RitualClueFacts | null,
  now?: string | number | Date,
): string[] {
  const lines: string[] = [];
  const msg = facts?.lastCommitMessage?.trim();
  if (msg) lines.push(`Its last words: “${clip(msg, 64)}”`);
  const quiet = quietSpan(facts?.pushedAt, now);
  if (quiet) lines.push(`Silent for ${quiet}`);
  const issues = facts?.openIssueCount;
  if (typeof issues === "number" && issues > 0) {
    lines.push(`${issues} ${issues === 1 ? "question" : "questions"} still waiting in the issues`);
  }
  const lang = facts?.primaryLanguage?.trim();
  if (lang) lines.push(`It still dreams in ${lang}`);
  const name = repo.trim() || "the spirit";
  lines.push(`Calling ${name} back…`, "Reading its last words…", "Something is answering…");
  return lines;
}

/* ---- Voice: phrase reveal ------------------------------------------------- */

export interface VoicePhrase {
  text: string;
  /** Delay from the start of the voice beat. */
  atMs: number;
  endsSentence: boolean;
}

/** Fade of one phrase. */
export const PHRASE_FADE_MS = 420;
const PHRASE_BASE_GAP_MS = 140;
const PHRASE_MS_PER_WORD = 34;
const SENTENCE_PAUSE_MS = 240;

function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}

/**
 * Splits the voice on sentence ends and on , ; : — (keeping the mark with the
 * phrase before it). Fragments of one or two words join their neighbour.
 * Lossless: the segments keep their trailing space, so joining them with ""
 * gives back the (whitespace-normalised) voice exactly.
 */
export function splitPhrases(voice: string): string[] {
  const text = typeof voice === "string" ? voice.replace(/\s+/g, " ").trim() : "";
  if (!text) return [];
  const parts = text.match(/[^,;:—.!?…]*(?:[,;:—]+|[.!?…]+["'”’)\]»]*)\s*|[^,;:—.!?…]+/g) ?? [text];
  const merged: string[] = [];
  for (const p of parts) {
    const prev = merged[merged.length - 1];
    if (prev !== undefined && (wordCount(p) <= 2 || (wordCount(prev) <= 2 && !SENTENCE_END.test(prev)))) {
      merged[merged.length - 1] = prev + p;
    } else {
      merged.push(p);
    }
  }
  return merged;
}

const SENTENCE_END = /[.!?…]["'”’)\]»]*\s*$/;

export function voicePlan(voice: string): { phrases: VoicePhrase[]; durationMs: number } {
  const parts = splitPhrases(voice);
  const phrases: VoicePhrase[] = [];
  let t = 0;
  parts.forEach((text, i) => {
    const endsSentence = SENTENCE_END.test(text);
    phrases.push({ text, atMs: t, endsSentence });
    if (i < parts.length - 1) {
      t += PHRASE_BASE_GAP_MS + wordCount(text) * PHRASE_MS_PER_WORD + (endsSentence ? SENTENCE_PAUSE_MS : 0);
    }
  });
  const last = parts[parts.length - 1];
  const durationMs = parts.length === 0 ? 0 : t + PHRASE_FADE_MS + Math.min(600, wordCount(last ?? "") * 24);
  return { phrases, durationMs };
}

/* ---- Reveal timeline ------------------------------------------------------ */

export const HUSH_MS = 420;
export const EXHIBIT_STAGGER_MS = 120;
export const EXHIBIT_FADE_MS = 280;
export const REACT_MS = 600;
export const VERDICT_LAND_MS = 480;

export type RevealBeat = "hush" | "voice" | "cause" | "exhibits" | "react" | "verdict" | "actions";

export const REVEAL_BEATS: readonly RevealBeat[] = [
  "hush",
  "voice",
  "cause",
  "exhibits",
  "react",
  "verdict",
  "actions",
];

/** Start of each beat, from the moment the answer is revealed. */
export function revealTimeline(
  voice: string,
  exhibitCount: number,
  reduced = false,
): Record<RevealBeat, number> & { doneMs: number } {
  if (reduced) {
    // Reduced motion: everything at once, in one short opacity fade.
    return { hush: 0, voice: 0, cause: 0, exhibits: 0, react: 0, verdict: 0, actions: 0, doneMs: 0 };
  }
  const { durationMs } = voicePlan(voice);
  const voiceAt = HUSH_MS;
  const causeAt = voiceAt + durationMs + 400;
  const exhibitsAt = causeAt + 600;
  const n = Math.max(0, Math.trunc(exhibitCount));
  const lastExhibitEnd = exhibitsAt + Math.max(0, n - 1) * EXHIBIT_STAGGER_MS + EXHIBIT_FADE_MS;
  const reactAt = lastExhibitEnd + 500;
  const verdictAt = reactAt + REACT_MS;
  const actionsAt = verdictAt + 700;
  return {
    hush: 0,
    voice: voiceAt,
    cause: causeAt,
    exhibits: exhibitsAt,
    react: reactAt,
    verdict: verdictAt,
    actions: actionsAt,
    doneMs: actionsAt + 240,
  };
}

/* ---- Candle reactions ----------------------------------------------------- */

export type CandleReaction = "none" | "flare" | "low" | "gutter" | "snuff";

/** How the candles answer each verdict. */
export const VERDICT_REACTION = {
  revive: "flare",
  finish: "low",
  seal: "gutter",
} as const satisfies Record<"revive" | "finish" | "seal", CandleReaction>;

export type ChamberOutcome =
  | { kind: "result"; verdict: keyof typeof VERDICT_REACTION }
  | { kind: "veil" | "weak" | "silent" }
  | null;

/**
 * The candles' reaction for an outcome. A verdict only shows once the reveal
 * reaches the "react" beat; failures react as soon as they arrive.
 */
export function candleReaction(outcome: ChamberOutcome, reachedReactBeat: boolean): CandleReaction {
  if (!outcome) return "none";
  if (outcome.kind === "result") return reachedReactBeat ? VERDICT_REACTION[outcome.verdict] : "none";
  return outcome.kind === "silent" ? "snuff" : "low";
}

/** Gap between candles going out, by reaction (0: all together). */
export const REACTION_STAGGER_MS: Record<CandleReaction, number> = {
  none: 0,
  flare: 0,
  low: 0,
  gutter: 140,
  snuff: 120,
};

/**
 * Delay before each candle reacts. Gutter and snuff go out from the edges
 * inward (the reverse of the centre-out ignition), one by one.
 */
export function reactionDelays(count: number, reaction: CandleReaction): number[] {
  const n = Math.max(0, Math.trunc(count));
  const order = centreOutOrder(n);
  const gap = REACTION_STAGGER_MS[reaction];
  return Array.from({ length: n }, (_, i) => (n - 1 - order.indexOf(i)) * gap);
}

/** Room warmth (0..1) for the share of candles lit and the reaction. */
export function roomWarmth(reaction: CandleReaction, litShare: number): number {
  switch (reaction) {
    case "flare":
      return 1;
    case "low":
      return 0.5;
    case "gutter":
      return 0.14;
    case "snuff":
      return 0.08;
    default:
      return Math.min(1, Math.max(0, Number.isFinite(litShare) ? litShare : 0));
  }
}
