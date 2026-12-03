"use client";

/**
 * The Lights toggle cutscene (daytime-lights-on, task 17.6).
 *
 * Two parts:
 *
 *  - `useThemeTransition`: the controller. `request(target)` plays the pure plan
 *    from `lib/theme-transition.ts`, commits the theme at the plan's `commitAt`
 *    and exposes `transitioning` so the Lights toggle can be disabled. Timers
 *    are cleared on unmount, `skip` is idempotent and a safety timeout commits
 *    the final theme at `total + SAFETY_MS`, so the theme can never be stuck.
 *    Requests while a transition plays are ignored. Without `matchMedia` (no
 *    way to know the motion preference) the theme is applied instantly.
 *  - `ThemeTransition`: the full-screen, aria-hidden overlay. Click or Escape
 *    skips. It unmounts when the plan ends, so it never keeps pointer events.
 *
 * Art: the fog uses the existing `fog-wisps` strip and the moon the existing
 * `moon.webp`, both through `themeArt`. Everything else is CSS. Colours come
 * from `@theme` tokens in `app/globals.css`.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

import {
  STEP_IDS,
  activeSteps,
  finalTheme,
  planTransition,
  type StepId,
  type TransitionPlan,
} from "@/lib/theme-transition";
import { themeArt, type Theme } from "@/lib/theme-art";

/** Extra time after the plan's total before the safety timeout commits. */
export const SAFETY_MS = 500;

export interface UseThemeTransitionOptions {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  reducedMotion: boolean;
  /** Called once at the lightning flash step (day to night only). */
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

export function useThemeTransition({
  theme,
  setTheme,
  reducedMotion,
  onFlash,
}: UseThemeTransitionOptions): ThemeTransitionController {
  const [run, setRun] = useState<{ plan: TransitionPlan; stage: number } | null>(null);

  const themeRef = useRef(theme);
  const setThemeRef = useRef(setTheme);
  const onFlashRef = useRef(onFlash);
  const activeRef = useRef<TransitionPlan | null>(null);
  const committedRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    themeRef.current = theme;
    setThemeRef.current = setTheme;
    onFlashRef.current = onFlash;
  });

  const clearTimers = useCallback((): void => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
  }, []);

  const finish = useCallback((): void => {
    const plan = activeRef.current;
    clearTimers();
    if (!plan) return;
    activeRef.current = null;
    if (!committedRef.current) {
      committedRef.current = true;
      setThemeRef.current(finalTheme(plan));
    }
    setRun(null);
  }, [clearTimers]);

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

      activeRef.current = plan;
      committedRef.current = false;
      setRun({ plan, stage: 0 });

      const times = new Set<number>([plan.commitAt, plan.total]);
      for (const step of plan.steps) {
        times.add(step.start);
        times.add(step.end);
      }
      times.delete(0);
      const flashAt = plan.steps.find((s) => s.id === STEP_IDS.flash)?.start ?? null;

      for (const at of times) {
        timersRef.current.push(
          setTimeout(() => {
            if (activeRef.current !== plan) return;
            if (at >= plan.commitAt && !committedRef.current) {
              committedRef.current = true;
              setThemeRef.current(finalTheme(plan));
            }
            if (flashAt !== null && at === flashAt) onFlashRef.current?.();
            if (at >= plan.total) {
              finish();
            } else {
              setRun((cur) => (cur && cur.plan === plan ? { plan, stage: at } : cur));
            }
          }, at),
        );
      }
      timersRef.current.push(setTimeout(finish, plan.total + SAFETY_MS));
    },
    [reducedMotion, finish],
  );

  // Never leave timers behind.
  useEffect(
    () => () => {
      clearTimers();
      activeRef.current = null;
    },
    [clearTimers],
  );

  return {
    request,
    skip: finish,
    transitioning: run !== null,
    plan: run?.plan ?? null,
    stage: run?.stage ?? 0,
  };
}

export interface ThemeTransitionProps {
  plan: TransitionPlan | null;
  /** Latest plan boundary reached, in ms. */
  stage: number;
  reducedMotion: boolean;
  onSkip: () => void;
}

const FILL = "absolute inset-0";

function isOn(plan: TransitionPlan, stage: number, ...ids: StepId[]): boolean {
  return activeSteps(plan, stage).some((s) => ids.includes(s.id));
}

export default function ThemeTransition({
  plan,
  stage,
  reducedMotion,
  onSkip,
}: ThemeTransitionProps) {
  const active = plan !== null;

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onSkip();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active, onSkip]);

  if (!plan) return null;

  const toNight = plan.target === "night";
  const crossfade = isOn(plan, stage, STEP_IDS.crossfade);

  return (
    <div
      aria-hidden="true"
      data-testid="theme-transition"
      data-direction={toNight ? "to-night" : "to-day"}
      data-reduced={reducedMotion ? "true" : "false"}
      onClick={onSkip}
      className="fixed inset-0 z-[70] cursor-pointer overflow-hidden"
    >
      {crossfade ? (
        <motion.div
          data-testid="tt-crossfade"
          className={FILL}
          style={{ backgroundColor: "var(--color-tt-wash)" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 0.2, ease: "linear" }}
        />
      ) : null}

      {!reducedMotion && toNight ? <NightFall plan={plan} stage={stage} /> : null}
      {!reducedMotion && !toNight ? <DayBreak plan={plan} stage={stage} /> : null}
    </div>
  );
}

function NightFall({ plan, stage }: { plan: TransitionPlan; stage: number }) {
  const dusk = isOn(plan, stage, STEP_IDS.sunSet, STEP_IDS.skyDusk);
  const flicker = isOn(plan, stage, STEP_IDS.flicker);
  const flash = isOn(plan, stage, STEP_IDS.flash);
  const fogIn = isOn(plan, stage, STEP_IDS.fogIn);
  const fogThin = isOn(plan, stage, STEP_IDS.fogThin);
  const moon = isOn(plan, stage, STEP_IDS.moonRise);
  const nightIn = isOn(plan, stage, STEP_IDS.nightFadeIn);

  // The dark veil: clear while dusk plays, flickers twice, then holds black
  // until the night scene fades in underneath.
  const veilAnimate = nightIn
    ? { opacity: 0 }
    : flicker
      ? { opacity: [0.2, 0.85, 0.3, 0.9, 0.5, 1] }
      : stage >= 1600
        ? { opacity: 1 }
        : { opacity: 0 };
  const veilDuration = nightIn ? 0.4 : flicker ? 0.8 : 0.05;

  return (
    <>
      {dusk ? (
        <>
          <motion.div
            data-testid="tt-dusk"
            className={FILL}
            style={{
              backgroundImage:
                "linear-gradient(to bottom, var(--color-tt-dusk-purple), var(--color-tt-dusk-orange))",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
          />
          <motion.div
            data-testid="tt-sun"
            className="absolute left-1/2 top-[20%] h-24 w-24 -translate-x-1/2 rounded-full"
            style={{
              backgroundColor: "var(--color-tt-sun)",
              boxShadow: "0 0 80px 30px var(--color-tt-sun-glow)",
            }}
            initial={{ y: 0, opacity: 1 }}
            animate={{ y: "60vh", opacity: 0 }}
            transition={{ duration: 0.8, ease: "easeIn" }}
          />
        </>
      ) : null}

      <motion.div
        data-testid="tt-veil"
        className={FILL}
        style={{ backgroundColor: "var(--color-tt-dark)" }}
        initial={false}
        animate={veilAnimate}
        transition={{ duration: veilDuration, ease: "linear" }}
      />

      {flash ? (
        <motion.div
          data-testid="tt-flash"
          className={FILL}
          style={{ backgroundColor: "var(--color-tt-flash)" }}
          initial={{ opacity: 1 }}
          animate={{ opacity: [1, 0, 0.6, 0] }}
          transition={{ duration: 0.3, ease: "linear" }}
        />
      ) : null}

      {moon ? (
        <motion.div
          data-testid="tt-moon"
          className="absolute right-[15%] top-[10%] h-32 w-32 bg-contain bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${themeArt("night", "/art/moon.webp")})` }}
          initial={{ y: "40vh", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
      ) : null}

      {fogIn || fogThin ? (
        <motion.div
          data-testid="tt-fog"
          className="absolute inset-x-0 bottom-0 h-[70%] bg-repeat-x"
          style={{
            backgroundImage: `url(${themeArt("night", "/art/fog-wisps.webp")})`,
            backgroundSize: "auto 100%",
            backgroundPosition: "bottom",
            maskImage: "linear-gradient(to top, black 60%, transparent)",
            WebkitMaskImage: "linear-gradient(to top, black 60%, transparent)",
          }}
          initial={{ y: "100%", opacity: 0.9 }}
          animate={fogThin ? { y: 0, opacity: 0.25 } : { y: 0, opacity: 0.9 }}
          transition={{ duration: fogThin ? 0.4 : 0.7, ease: "easeOut" }}
        />
      ) : null}
    </>
  );
}

function DayBreak({ plan, stage }: { plan: TransitionPlan; stage: number }) {
  const sunrise = isOn(plan, stage, STEP_IDS.sunrise);
  const appear = isOn(plan, stage, STEP_IDS.dayAppear);
  const gold = isOn(plan, stage, STEP_IDS.warmGold, STEP_IDS.dayAppear);

  return (
    <>
      {gold ? (
        <motion.div
          data-testid="tt-gold"
          className={FILL}
          style={{ backgroundColor: "var(--color-tt-gold)" }}
          initial={{ opacity: appear ? 1 : 0 }}
          animate={{ opacity: appear ? 0 : 1 }}
          transition={{ duration: appear ? 0.4 : 0.8, ease: "easeInOut" }}
        />
      ) : null}
      {sunrise ? (
        <motion.div
          data-testid="tt-sunrise"
          className="absolute left-1/2 top-[30%] h-24 w-24 -translate-x-1/2 rounded-full"
          style={{
            backgroundColor: "var(--color-tt-sun)",
            boxShadow: "0 0 80px 30px var(--color-tt-sun-glow)",
          }}
          initial={{ y: "40vh", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      ) : null}
    </>
  );
}
