/**
 * Day copy: every UI string that changes in the daytime "Lights on" theme.
 * Pure data and one lookup. No I/O, no clock, no React. Night strings are the
 * original wording and stay as they were; data, ids and test ids never change.
 */
import type { Theme } from "./theme-art";
import type { TransitionPlan } from "./theme-transition";

export interface DayCopyEntry {
  readonly night: string;
  readonly day: string;
}

export const DAY_COPY = {
  // Place names.
  "place.sky": { night: "The Restless Sky", day: "The Open Sky" },
  "place.gate": { night: "Beyond the Gate", day: "The Garden Gate" },
  "place.ground": { night: "Hallowed Ground", day: "The Memorial Garden" },
  "place.crypt": { night: "The Crypt", day: "The Keepsake Vault" },

  // Summary line and legend nouns (singular / plural).
  "count.ghost.one": { night: "ghost", day: "drifting" },
  "count.ghost.many": { night: "ghosts", day: "drifting" },
  "count.risen.one": { night: "risen", day: "waking" },
  "count.risen.many": { night: "risen", day: "waking" },
  "count.zombie.one": { night: "zombie", day: "dozing" },
  "count.zombie.many": { night: "zombies", day: "dozing" },
  "count.tombstone.one": { night: "at rest", day: "remembered" },
  "count.tombstone.many": { night: "at rest", day: "remembered" },
  "count.coffin.one": { night: "sealed", day: "kept" },
  "count.coffin.many": { night: "sealed", day: "kept" },

  // Pager.
  "pager.nearer": { night: "‹ Nearer the gate", day: "‹ Nearer the gate" },
  "pager.nearer.title": {
    night: "Previous page: newer projects, nearer the gate",
    day: "Previous page: newer projects, nearer the gate",
  },
  "pager.deeper": { night: "Deeper into the dark ›", day: "Further down the path ›" },
  "pager.deeper.title": {
    night: "Next page: older projects, deeper into the dark",
    day: "Next page: older projects, further down the path",
  },

  // Turning-soon banner (the day banner shows the countdown after the phrase).
  "turning.phrase": { night: "turns in", day: "needs a little care" },

  // Plaque sub-lines for tombstones and coffins.
  "plaque.tombstone": { night: "at rest", day: "remembered" },
  "plaque.coffin": { night: "sealed", day: "kept" },

  // Register table "Place" column header.
  "table.place": { night: "Place", day: "Where it lives" },

  // Place call-to-action on the estate map plaques.
  "cta.sky": { night: "Rise to them →", day: "Look up →" },
  "cta.gate": { night: "Open the gate →", day: "Open the garden gate →" },
  "cta.ground": { night: "Walk the ground →", day: "Stroll the garden →" },
  "cta.crypt": { night: "Descend to the crypt →", day: "Visit the vault →" },

  // Travel transition label (the map name shown on the reduced-motion card).
  "travel.estate": { night: "The Estate", day: "The Estate" },

  // Plaque count lines. `{n}` is replaced with the count.
  "plaque.sky.empty": { night: "No ghosts linger", day: "The sky is clear" },
  "plaque.sky.one": { night: "{n} ghost still wanders", day: "{n} project drifting by" },
  "plaque.sky.many": { night: "{n} ghosts still wander", day: "{n} projects drifting by" },
  "plaque.gate.empty": { night: "The gate stands empty", day: "The garden gate is quiet" },
  "plaque.gate.one": {
    night: "{n} undead shambles here, waiting for a verdict",
    day: "{n} project dozing here, waiting for a decision",
  },
  "plaque.gate.many": {
    night: "{n} undead shamble here, waiting for a verdict",
    day: "{n} projects dozing here, waiting for a decision",
  },
  "plaque.gate.risen.one": { night: "{n} has risen", day: "{n} is waking" },
  "plaque.gate.risen.many": { night: "{n} have risen", day: "{n} are waking" },
  "plaque.ground.empty": { night: "No finished works at rest", day: "No finished works yet" },
  "plaque.ground.one": { night: "{n} finished work at rest", day: "{n} finished work remembered" },
  "plaque.ground.many": {
    night: "{n} finished works at rest",
    day: "{n} finished works remembered",
  },
  "plaque.crypt.empty": { night: "No one sealed away yet", day: "Nothing kept here yet" },
  "plaque.crypt.many": { night: "{n} sealed away", day: "{n} kept safe" },

  // Empty cemetery card.
  "empty.ground.title": {
    night: "No tombstones rest here yet",
    day: "No memorials yet.",
  },
  "empty.ground.body": {
    night: "One plot waits, unmarked. A stone will stand here when a project is done.",
    day: "A stone will be placed here when a project is finished.",
  },

  // Empty open sky and empty keepsake vault cards.
  "empty.sky.title": { night: "No ghosts haunt this sky", day: "The sky is clear" },
  "empty.sky.body": {
    night: "The hook is empty. A lantern will hang here when a project wakes.",
    day: "A little light will appear here when a project wakes.",
  },
  "empty.crypt.title": { night: "No coffins lie sealed here", day: "Nothing kept here yet" },
  "empty.crypt.body": {
    night: "The door stays shut. A chain will bind it when a project is let go.",
    day: "A keepsake will be placed here when a project is set aside.",
  },

  // Header pill on the sample estate (shown uppercase by the header).
  "estate.pill": { night: "Haunted Estate", day: "Sample garden" },

  // Map whispers. `{repo}` is replaced with the repo name.
  "whisper.zombie": {
    night: "{repo} is still waiting for you…",
    day: "{repo} would love a visit…",
  },
  "whisper.turning": {
    night: "{repo} grows cold…",
    day: "{repo} misses you…",
  },
} as const satisfies Record<string, DayCopyEntry>;

export type DayCopyKey = keyof typeof DAY_COPY;

/** Every entry as `[key, { night, day }]`, for tests that iterate the table. */
export const DAY_COPY_ENTRIES: ReadonlyArray<readonly [DayCopyKey, DayCopyEntry]> =
  (Object.keys(DAY_COPY) as DayCopyKey[]).map((k) => [k, DAY_COPY[k]] as const);

/**
 * Strings for the day info card (day only; the card never renders at night).
 * Kept apart from `DAY_COPY` because there is no night wording to preserve.
 * Every value passes the banned-words rule except `hint`, the one documented
 * exception: it points to the séance, which only exists at night.
 */
export const DAY_CARD_COPY = {
  openOnGitHub: "Open on GitHub",
  close: "Close",
  hint: "Turn the lights off to hold a séance.",
  tendedToday: "last tended today",
  tendedYesterday: "last tended yesterday",
  tendedDays: "last tended {n} days ago",
  tendedMonth: "last tended 1 month ago",
  tendedMonths: "last tended {n} months ago",
  tendedYear: "last tended 1 year ago",
  tendedYears: "last tended {n} years ago",
  starOne: "{n} star",
  starMany: "{n} stars",
} as const;

/**
 * Day copy for the edge screens (unknown user, GitHub unreachable, app 404).
 * Day only; night copy stays in `edgeCopy` (`lib/edge-states.ts`). No digits.
 */
export const EDGE_DAY_COPY = {
  notFound: {
    heading: "We couldn't find a garden by that name",
    body: "We looked everywhere and found no garden under that name. Check the spelling, or tour the sample garden instead.",
  },
  network: {
    heading: "We can't reach GitHub right now",
    body: "The road to GitHub is cut off right now, and it was not your doing. Try again in a moment, or tour the sample garden.",
  },
  appNotFound: {
    heading: "We couldn't find a garden by that name",
    body: "That page isn't here. Try again from the gate, or tour the sample garden.",
  },
  rateLimited: {
    heading: "The garden is resting",
    body: "GitHub asked us to slow down. Try again in a few minutes.",
  },
  serverError: {
    heading: "Something went wrong on our end",
    body: "Give it a moment and try again.",
  },
  empty: {
    heading: "Nothing planted here yet",
    body: "This account has no public repositories to show.",
  },
  tour: "Tour the sample garden",
  retry: "Try again",
} as const;

/** Loading card strings (rotating lines, slow note, progress bar labels). No digits. */
export const LOADING_COPY = {
  lines: {
    day: ["Counting the flowers…", "Waking the statues…", "Opening the gate…"],
    night: [
      "Walking the grounds…",
      "Counting the graves…",
      "Lighting the lanterns…",
    ],
  },
  note: {
    day: "Big gardens take a little longer the first time.",
    night: "Big graveyards take a little longer the first time.",
  },
  progressLabel: "Loading the graveyard",
  progressText: "Still loading",
} as const;

/**
 * Header toggle strings, shared by both themes. `lights` / `sound` are the
 * visible labels; the others are the state-based accessible names.
 */
export const TOGGLE_COPY = {
  lights: "Lights",
  sound: "Sound",
  lightsOn: "Lights on",
  lightsOff: "Lights off",
  soundOn: "Sound on",
  soundOff: "Sound off",
} as const;

/**
 * Share dialog and entry-point strings. `heading` and `entry` differ by theme;
 * the rest are shared. Night wording ("Share this grave", "Share your
 * graveyard") is the original product voice.
 */
export const SHARE_COPY = {
  heading: { night: "Share this grave", day: "Share" },
  /** Header entry-point label. */
  entry: { night: "Share your graveyard", day: "Share" },
  /** Day info card entry-point label. */
  cardEntry: "Share",
  copyGarden: "Copy garden link",
  copyGraveyard: "Copy graveyard link",
  copied: "Copied",
  badgeToggle: "Add a badge to your README",
} as const;

/**
 * Site name per theme. Documented exception to the banned-words rule: the
 * night name is the product name. Metadata and og:image keep the night name.
 */
export const SITE_NAME_COPY = { night: "Repo Graveyard", day: "Repo Garden" } as const;

/** Landing tagline naming both halves. Documented exception (names the night product). */
export const LANDING_TAGLINE = "Repo Garden by day. Repo Graveyard by night.";

/** Live cutscene state: the plan and the ms of the latest boundary reached. */
export interface WordmarkPhase {
  readonly plan: TransitionPlan;
  readonly stage: number;
}

/**
 * The wordmark to show. Without a cutscene it follows the theme. During a
 * Lights cutscene (either direction) it shows the starting theme's name until
 * the switch point (`plan.commitAt`, hidden under the dark or the dawn wash)
 * and the target's name from then on, so it changes in step with the scene.
 * Pure.
 */
export function wordmarkFor(theme: Theme, phase: WordmarkPhase | null): string {
  if (phase && phase.plan.total > 0) {
    const { plan, stage } = phase;
    const shown = stage >= plan.commitAt ? plan.target : plan.from;
    return SITE_NAME_COPY[shown];
  }
  return theme === "day" ? SITE_NAME_COPY.day : SITE_NAME_COPY.night;
}

/** Friendly "last tended" wording from whole days quiet. Pure; no clock. */
export function lastTendedPhrase(daysQuiet: number): string {
  const d = Number.isFinite(daysQuiet) ? Math.max(0, Math.floor(daysQuiet)) : 0;
  const c = DAY_CARD_COPY;
  if (d < 1) return c.tendedToday;
  if (d === 1) return c.tendedYesterday;
  if (d < 30) return c.tendedDays.replace("{n}", String(d));
  if (d < 365) {
    const m = Math.floor(d / 30);
    return m === 1 ? c.tendedMonth : c.tendedMonths.replace("{n}", String(m));
  }
  const y = Math.floor(d / 365);
  return y === 1 ? c.tendedYear : c.tendedYears.replace("{n}", String(y));
}

/** Star count wording. */
export function starsPhrase(count: number): string {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return (n === 1 ? DAY_CARD_COPY.starOne : DAY_CARD_COPY.starMany).replace(
    "{n}",
    String(n),
  );
}

/** Look up a string for a theme. Night returns the original night string. */
export function dayCopy(theme: Theme, key: DayCopyKey): string {
  return theme === "day" ? DAY_COPY[key].day : DAY_COPY[key].night;
}

/** Place-name key for a place id. */
export function placeNameKey(place: "sky" | "gate" | "ground" | "crypt"): DayCopyKey {
  return `place.${place}`;
}

/** Call-to-action key for a place id. */
export function placeCtaKey(place: "sky" | "gate" | "ground" | "crypt"): DayCopyKey {
  return `cta.${place}`;
}

/** Look up a count template for a theme and fill in `{n}`. */
export function dayCopyN(theme: Theme, key: DayCopyKey, n: number): string {
  return dayCopy(theme, key).replace("{n}", String(n));
}

/** Summary/legend noun key for a lifecycle state and count. */
export function countKey(
  state: "ghost" | "risen" | "zombie" | "tombstone" | "coffin",
  count: number,
): DayCopyKey {
  return `count.${state}.${count === 1 ? "one" : "many"}`;
}
