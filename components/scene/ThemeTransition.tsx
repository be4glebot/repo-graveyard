"use client";

/**
 * The Lights toggle cutscene.
 *
 *  - `useThemeTransition`: the controller. `request(target)` plays the plan
 *    from `lib/theme-transition.ts`: it advances through the plan boundaries
 *    on timers, commits the theme at `commitAt` (hidden under the dark beat),
 *    and HOLDS at two gates: before going dark until the target theme's key
 *    art is decoded, and before the reveal until the committed scene's
 *    on-screen images are decoded (each bounded by a timeout). `stage` is the
 *    latest boundary reached, so React renders only at beat changes; all
 *    motion inside a beat is CSS (`app/styles/transitions.css`).
 *    `transitioning` disables the toggle; `skip` jumps to the end; requests
 *    during a transition are ignored. The art for the other theme is warmed
 *    while the page is idle, so the gates normally pass at once.
 *  - `ThemeTransition`: the full-screen, aria-hidden overlay. Click or Escape
 *    skips. It unmounts when the plan ends.
 *
 * Lights off: the real scene cools and dims, the lamps falter twice (shallow
 * dips, no flashes), it goes dark, and night is revealed through a soft iris
 * that opens from the moon while the moon rises; the creatures then fade up
 * in a 40 ms stagger. Lights on: a warm dawn wash grows from the moon's slot,
 * the day commits under it, and it lifts as the sun rises.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getImageProps } from "next/image";

import {
  ART_GATE_TIMEOUT_MS,
  DOM_GATE_TIMEOUT_MS,
  NIGHT_BEATS,
  STEP_IDS,
  activeSteps,
  finalTheme,
  planBoundaries,
  planTransition,
  type StepId,
  type TransitionPlan,
} from "@/lib/theme-transition";
import { themeArt, type Theme } from "@/lib/theme-art";

/** Extra time after the longest possible run before the safety commit. */
export const SAFETY_MS = 500;

export interface UseThemeTransitionOptions {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  reducedMotion: boolean;
  /** @deprecated The cutscene no longer flashes; never called. */
  onFlash?: () => void;
}

export interface ThemeTransitionController {
  /** Start a transition to `target`. Ignored while one plays or if already there. */
  request: (target: Theme) => void;
  /** Jump to the final state now. Idempotent. */
  skip: () => void;
  transitioning: boolean;
  plan: TransitionPlan | null;
  /** ms of the latest plan boundary reached. */
  stage: number;
}

/* ------------------------------------------------------------------------ */
/* Art warm-up and decode gates                                              */
/* ------------------------------------------------------------------------ */

const warmed = new Map<string, Promise<void>>();

function decodeOnce(key: string, make: () => HTMLImageElement): Promise<void> {
  const hit = warmed.get(key);
  if (hit) return hit;
  const img = make();
  const p = (typeof img.decode === "function" ? img.decode() : Promise.resolve()).catch(
    () => undefined,
  );
  warmed.set(key, p);
  return p;
}

/** Warm a next/image source exactly as `<Image fill sizes=…>` would request it. */
function warmNextImage(src: string, sizes: string): Promise<void> {
  return decodeOnce(`${src}|${sizes}`, () => {
    const { props } = getImageProps({ src, alt: "", fill: true, sizes });
    const img = new window.Image();
    if (props.sizes) img.sizes = props.sizes;
    if (props.srcSet) img.srcset = props.srcSet;
    img.src = props.src;
    return img;
  });
}

/** Warm a plain CSS background asset. */
function warmRaw(src: string): Promise<void> {
  return decodeOnce(src, () => {
    const img = new window.Image();
    img.src = src;
    return img;
  });
}

/** Key art for `theme` on the current view, decoded. Never rejects. */
function warmThemeArt(theme: Theme): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const view = document.querySelector<HTMLElement>("#scene-root")?.dataset.view ?? "map";
  const jobs: Promise<void>[] = [];
  if (view === "map") {
    jobs.push(
      warmNextImage(themeArt(theme, "/art/bg-far.webp"), "106vw"),
      warmRaw(themeArt(theme, "/art/mg-fence.webp")),
      warmRaw(themeArt(theme, "/art/mg-fence-tile.webp")),
      warmRaw(themeArt(theme, "/art/fg-frame.webp")),
    );
  } else {
    const plate = themeArt(theme, `/art/place-${view}.webp`);
    jobs.push(warmNextImage(plate, "100vw"), warmRaw(plate));
  }
  // The moon has no day twin and the sun no night one: themeArt passes both
  // through unchanged, which keeps every art path behind the one resolver.
  jobs.push(
    theme === "night"
      ? warmNextImage(themeArt("night", "/art/moon.webp"), "130px")
      : warmNextImage(themeArt("day", "/art/day/sun.webp"), "130px"),
  );
  return Promise.all(jobs).then(() => undefined);
}

/** Every on-screen image in the scene, decoded. Never rejects. */
function sceneImagesDecoded(): Promise<void> {
  const root = document.getElementById("scene-root");
  if (!root) return Promise.resolve();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const imgs = [...root.querySelectorAll("img")].filter((img) => {
    const r = img.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
  });
  return Promise.all(imgs.slice(0, 40).map((img) => img.decode().catch(() => undefined))).then(
    () => undefined,
  );
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, Math.max(0, ms)));
const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (left: number) =>
      left <= 0 ? resolve() : requestAnimationFrame(() => step(left - 1));
    step(n);
  });
const within = (p: Promise<void>, ms: number) => Promise.race([p, sleep(ms)]);

/* ------------------------------------------------------------------------ */
/* Controller                                                                */
/* ------------------------------------------------------------------------ */

export function useThemeTransition({
  theme,
  setTheme,
  reducedMotion,
}: UseThemeTransitionOptions): ThemeTransitionController {
  const [run, setRun] = useState<{ plan: TransitionPlan; stage: number } | null>(null);

  const themeRef = useRef(theme);
  const setThemeRef = useRef(setTheme);
  const activeRef = useRef<{ plan: TransitionPlan; cancelled: boolean } | null>(null);
  const committedRef = useRef(false);
  const safetyRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    themeRef.current = theme;
    setThemeRef.current = setTheme;
  });

  // Warm the other theme's art while the page is idle.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const other: Theme = theme === "day" ? "night" : "day";
    const idle =
      (window as Window & { requestIdleCallback?: (cb: () => void) => number })
        .requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1200));
    idle(() => void warmThemeArt(other));
  }, [theme]);

  const finish = useCallback((): void => {
    const active = activeRef.current;
    if (safetyRef.current) clearTimeout(safetyRef.current);
    safetyRef.current = null;
    if (!active) return;
    active.cancelled = true;
    activeRef.current = null;
    if (!committedRef.current) {
      committedRef.current = true;
      setThemeRef.current(finalTheme(active.plan));
    }
    setRun(null);
  }, []);

  const request = useCallback(
    (target: Theme): void => {
      if (activeRef.current) return; // rapid toggles are ignored
      if (target === themeRef.current) return;
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        setThemeRef.current(target);
        return;
      }
      const plan = planTransition(themeRef.current, target, reducedMotion);
      if (plan.total === 0) return;

      const active = { plan, cancelled: false };
      activeRef.current = active;
      committedRef.current = false;
      setRun({ plan, stage: 0 });

      const artReady = warmThemeArt(target);
      safetyRef.current = setTimeout(
        finish,
        plan.total + ART_GATE_TIMEOUT_MS + DOM_GATE_TIMEOUT_MS + SAFETY_MS,
      );

      void (async () => {
        const t0 = performance.now();
        let held = 0;
        for (const at of planBoundaries(plan)) {
          await sleep(t0 + at + held - performance.now());
          if (active.cancelled) return;
          if (at === plan.gates.art) {
            const w = performance.now();
            await within(artReady, ART_GATE_TIMEOUT_MS);
            held += performance.now() - w;
            if (active.cancelled) return;
          }
          if (at >= plan.commitAt && !committedRef.current) {
            committedRef.current = true;
            setThemeRef.current(finalTheme(plan));
          }
          if (at === plan.gates.dom) {
            const w = performance.now();
            await frames(2);
            await within(sceneImagesDecoded(), DOM_GATE_TIMEOUT_MS);
            held += performance.now() - w;
            if (active.cancelled) return;
          }
          if (at >= plan.total) {
            finish();
            return;
          }
          setRun((cur) => (cur && cur.plan === plan ? { plan, stage: at } : cur));
        }
      })();
    },
    [reducedMotion, finish],
  );

  // Never leave a run behind.
  useEffect(
    () => () => {
      if (activeRef.current) activeRef.current.cancelled = true;
      activeRef.current = null;
      if (safetyRef.current) clearTimeout(safetyRef.current);
    },
    [],
  );

  return {
    request,
    skip: finish,
    transitioning: run !== null,
    plan: run?.plan ?? null,
    stage: run?.stage ?? 0,
  };
}

/* ------------------------------------------------------------------------ */
/* Overlay                                                                   */
/* ------------------------------------------------------------------------ */

export interface ThemeTransitionProps {
  plan: TransitionPlan | null;
  /** Latest plan boundary reached, in ms. */
  stage: number;
  reducedMotion: boolean;
  onSkip: () => void;
}

/** Elements that fade up in the settle beat (map groups, place creatures). */
const CREATURE_SELECTOR = [
  '[data-testid$="-representatives"]',
  '[data-testid="scatter-creature"]',
  '[data-testid="world-creature"]',
  "[data-creature-name]",
].join(",");

function sceneEl<T extends Element = HTMLElement>(selector: string): T | null {
  return document.querySelector<T & Element>(`#scene-root ${selector}`);
}

/** The moon (or sun) centre in viewport px, or a sky-corner fallback. */
function celestialOrigin(): { x: number; y: number } {
  const el = sceneEl("[data-moon-source]") ?? sceneEl("[data-sun-source]");
  const r = el?.getBoundingClientRect();
  if (r && r.width > 0 && r.bottom > 0 && r.top < window.innerHeight) {
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return { x: window.innerWidth * 0.76, y: window.innerHeight * 0.14 };
}

function beatOf(plan: TransitionPlan, stage: number): StepId | "done" {
  return activeSteps(plan, stage)[0]?.id ?? "done";
}

export default function ThemeTransition({
  plan,
  stage,
  reducedMotion,
  onSkip,
}: ThemeTransitionProps) {
  const active = plan !== null;
  const rootRef = useRef<HTMLDivElement>(null);
  const beat = plan ? beatOf(plan, stage) : "done";
  const toNight = plan?.target === "night";
  const skipRef = useRef<() => void>(onSkip);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        skipRef.current();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active]);

  // Iris origin: re-measured at each beat (the moon only exists after commit).
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !plan) return;
    const { x, y } = celestialOrigin();
    root.style.setProperty("--ox", `${Math.round(x)}px`);
    root.style.setProperty("--oy", `${Math.round(y)}px`);
  }, [plan, stage]);

  // Choreography on the real scene (Web Animations, no React renders). The
  // animations are left to run out on their own (fill "backwards" leaves no
  // residue); a skip fast-forwards every one of them.
  const animsRef = useRef<Animation[]>([]);
  useEffect(() => {
    if (!plan || reducedMotion || typeof document === "undefined") return;
    const push = (a: Animation | undefined) => {
      if (a) animsRef.current.push(a);
    };
    const ease = "cubic-bezier(0.16, 1, 0.3, 1)";
    if (toNight && beat === STEP_IDS.lightsDim) {
      push(
        sceneEl("[data-sun-source]")?.animate?.(
          [
            { translate: "0 0", opacity: 1 },
            { translate: "0 40px", opacity: 0 },
          ],
          {
            duration: NIGHT_BEATS.dimEnd + 200,
            easing: "cubic-bezier(0.55, 0, 0.75, 0.3)",
            fill: "forwards",
          },
        ),
      );
    }
    if (toNight && beat === STEP_IDS.moonReveal) {
      const revealMs = NIGHT_BEATS.revealEnd - NIGHT_BEATS.revealStart;
      push(
        sceneEl("[data-moon-source]")?.animate?.(
          [
            { translate: "0 24px", opacity: 0.25 },
            { translate: "0 0", opacity: 1 },
          ],
          { duration: revealMs, easing: ease, fill: "backwards" },
        ),
      );
      const vh = window.innerHeight;
      [...document.querySelectorAll<HTMLElement>(`#scene-root :is(${CREATURE_SELECTOR})`)]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.bottom > 0 && r.top < vh;
        })
        .slice(0, 12)
        .forEach((el, i) => {
          push(
            el.animate?.(
              [
                { opacity: 0, translate: "0 8px" },
                { opacity: 1, translate: "0 0" },
              ],
              { duration: 300, delay: revealMs - 180 + i * 40, easing: ease, fill: "backwards" },
            ),
          );
        });
    }
    if (!toNight && beat === STEP_IDS.dayAppear) {
      push(
        sceneEl("[data-sun-source]")?.animate?.(
          [
            { translate: "0 20px", opacity: 0 },
            { translate: "0 0", opacity: 1 },
          ],
          { duration: 600, easing: ease, fill: "backwards" },
        ),
      );
    }
  }, [plan, beat, toNight, reducedMotion]);

  const skip = useCallback((): void => {
    for (const a of animsRef.current) a.finish();
    animsRef.current = [];
    onSkip();
  }, [onSkip]);

  useEffect(() => {
    skipRef.current = skip;
    if (!active) animsRef.current = [];
  }, [skip, active]);

  if (!plan) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-testid="theme-transition"
      data-direction={toNight ? "to-night" : "to-day"}
      data-reduced={reducedMotion ? "true" : "false"}
      data-beat={beat}
      onClick={skip}
      className="rg-tt"
    >
      {reducedMotion ? (
        <div data-testid="tt-crossfade" className="rg-tt__xfade" />
      ) : toNight ? (
        <NightFall beat={beat} />
      ) : (
        <DayBreak beat={beat} />
      )}
    </div>
  );
}

function NightFall({ beat }: { beat: StepId | "done" }) {
  const preReveal =
    beat === STEP_IDS.lightsDim || beat === STEP_IDS.lampsFalter || beat === STEP_IDS.dark;
  return (
    <>
      {preReveal ? (
        <>
          <div data-testid="tt-grade" className="rg-tt__grade" />
          <div data-testid="tt-shade" className="rg-tt__shade" data-beat={beat} />
        </>
      ) : null}
      {beat === STEP_IDS.dark ? <div className="rg-tt__glow" /> : null}
      {beat === STEP_IDS.moonReveal ? (
        <>
          <div data-testid="tt-veil" className="rg-tt__veil" />
          <div className="rg-tt__bloom" />
        </>
      ) : null}
    </>
  );
}

function DayBreak({ beat }: { beat: StepId | "done" }) {
  if (beat !== STEP_IDS.dawnWash && beat !== STEP_IDS.dayAppear) return null;
  return <div data-testid="tt-dawn" className="rg-tt__dawn" data-beat={beat} />;
}
