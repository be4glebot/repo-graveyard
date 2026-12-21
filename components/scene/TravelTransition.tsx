"use client";

/**
 * Travel between the estate map and a place.
 *
 * `TravelStage` is ALWAYS mounted by `SceneView` and renders keyed view
 * slots, so the view we arrive at is never remounted when a travel ends.
 * While a travel runs, the REAL source view zooms out of sight while the REAL
 * destination is pre-mounted hidden (`startTransition`, after the zoom has
 * started on the compositor) and its on-screen images decode; at the cut the
 * slots swap. Everything moves with Web Animations on the slot elements
 * (transform + opacity) and a fixed vignette: React renders three times per
 * travel (start, pre-mount, cut), nothing is set per frame, nothing is blurred.
 *
 * Into a place (950 ms):
 *
 *   | t (ms)   | beat                                                         |
 *   |----------|--------------------------------------------------------------|
 *   | 0–250    | the other places fade out (`--travel-others-fade` 1 → 0)      |
 *   | 0–480    | map zooms 1 → 1.7 toward the clicked place (ease-in), fading |
 *   |          | to dark over the last 45 %; the vignette closes; a fog       |
 *   |          | wisp sweeps across                                           |
 *   | 480      | cut (the stage is dark, the chrome stays)                    |
 *   | 480–950  | place settles 1.06 → 1 and fades in (ease-out-expo); the     |
 *   |          | vignette opens; heading eases up; creatures stagger in 45 ms |
 *   | 950      | done; SceneView moves focus to the place heading             |
 *
 * Back to the map (800 ms): the place eases 1 → 0.94 and fades (0–400), cut
 * at 400, then the map pulls back 1.4 → 1 from the place we left (400–800).
 *
 * Reduced motion: a 150 ms fade (75 out, cut, 75 in), no zoom.
 * Skip: Escape / Enter / Space (not Tab) or a pointer press jumps to the end.
 */

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import type { PlaceId } from "@/lib/estate-view";
import {
  fogTextureServerSnapshot,
  fogTextureUrl,
  subscribeFogTexture,
} from "@/lib/fog-texture";
import type { Theme } from "@/lib/theme-art";

/** Which way the pull runs: into a place, or back out to the map. */
export type TravelDirection = "in" | "out";

export interface TravelSpec {
  from: "map" | PlaceId;
  to: "map" | PlaceId;
  place: PlaceId;
  direction: TravelDirection;
}

/** Timings (ms). */
export const TRAVEL_IN = { cut: 480, total: 950 } as const;
export const TRAVEL_OUT = { cut: 400, total: 800 } as const;
export const TRAVEL_REDUCED = { cut: 75, total: 150 } as const;

const EASE_IN = "cubic-bezier(0.55, 0, 0.8, 0.25)";
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
const EASE_SOFT = "cubic-bezier(0.65, 0, 0.35, 1)";

const SKIP_KEYS = new Set(["Escape", "Enter", " ", "Spacebar"]);

const nextFrames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (left: number) =>
      left <= 0 ? resolve() : requestAnimationFrame(() => step(left - 1));
    step(n);
  });

/** Centre of `el` relative to `stage`, in px. */
function centreIn(stage: HTMLElement, el: Element | null): { x: number; y: number } {
  const s = stage.getBoundingClientRect();
  const r = el?.getBoundingClientRect();
  if (!r || r.width === 0) return { x: s.width / 2, y: Math.min(s.height, window.innerHeight) / 2 };
  return { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top };
}

function placeAnchor(stage: HTMLElement, place: PlaceId): Element | null {
  return (
    stage.querySelector(`[data-testid="estate-place-${place}-representatives"]`) ??
    stage.querySelector(`[data-testid="estate-place-${place}"]`)
  );
}

/** Creatures to stagger in on arrival, in reading order, on-screen only. */
function arrivalCreatures(stage: HTMLElement): HTMLElement[] {
  const vh = window.innerHeight;
  return [
    ...stage.querySelectorAll<HTMLElement>(
      '[data-testid="scatter-creature"], [data-testid="scatter-plaque"]',
    ),
  ]
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 0 && r.bottom > 0 && r.top < vh)
    .sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left)
    .slice(0, 14)
    .map(({ el }) => el);
}

export interface TravelStageProps {
  /** The running travel, or null when idle. */
  travel: TravelSpec | null;
  reducedMotion: boolean;
  /** Visual theme only (vignette tint). */
  theme?: Theme;
  /** The current view identity (keys the idle slot so it is never remounted). */
  view: "map" | PlaceId;
  /** The current view when idle. */
  idle: ReactNode;
  /** The REAL source view (shown until the cut). */
  from: ReactNode;
  /** The REAL destination view (pre-mounted hidden during the zoom). */
  to: ReactNode;
  /** Switch the committed view at the cut. */
  onCut: () => void;
  /** Clear the travel (SceneView then moves focus). */
  onDone: () => void;
}

const SLOT_IN_FLOW = "relative min-h-dvh w-full";
/** Pre-mounted destination: laid out (so it can be measured and its images
 *  decode) but unseen and inert. Opacity 0 as well as `invisible`, because a
 *  child that sets `visibility: visible` would otherwise show through. */
const SLOT_HIDDEN = "invisible pointer-events-none absolute inset-x-0 top-0 min-h-dvh w-full opacity-0";

/** On-screen images in `root`, decoded (never rejects). */
function decodeImages(root: HTMLElement): Promise<void> {
  const vh = window.innerHeight;
  const imgs = [...root.querySelectorAll("img")].filter((img) => {
    const r = img.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < vh;
  });
  return Promise.all(imgs.slice(0, 30).map((i) => i.decode().catch(() => undefined))).then(
    () => undefined,
  );
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function TravelStage({
  travel,
  reducedMotion,
  theme = "night",
  view,
  idle,
  from,
  to,
  onCut,
  onDone,
}: TravelStageProps) {
  const srcRef = useRef<HTMLDivElement>(null);
  const dstRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const [cutFor, setCutFor] = useState<TravelSpec | null>(null);
  const [mountFor, setMountFor] = useState<TravelSpec | null>(null);
  const cut = travel !== null && cutFor === travel;
  // Mounted from the cut at the latest, so a skip never shows an empty stage.
  const toMounted = travel !== null && (mountFor === travel || cut);

  const onCutRef = useRef(onCut);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onCutRef.current = onCut;
    onDoneRef.current = onDone;
  });

  const fogUrl = useSyncExternalStore(subscribeFogTexture, fogTextureUrl, fogTextureServerSnapshot);

  // Skip handle for the running travel.
  const skipRef = useRef<(() => void) | null>(null);
  const skip = useCallback(() => skipRef.current?.(), []);

  useEffect(() => {
    const src = srcRef.current;
    if (!travel || !src) return;
    const veil = veilRef.current;
    const anims: Animation[] = [];
    let cancelled = false;
    let didCut = false;
    let finished = false;

    const track = (a: Animation | undefined): Animation | undefined => {
      if (a) anims.push(a);
      return a;
    };
    const clearAll = (): void => {
      for (const a of anims) a.cancel();
      anims.length = 0;
      for (const el of [srcRef.current, dstRef.current]) {
        if (!el) continue;
        el.style.transformOrigin = "";
        el.style.willChange = "";
      }
    };
    const doCut = (): void => {
      if (didCut) return;
      didCut = true;
      setCutFor(travel);
      onCutRef.current();
    };
    const end = (): void => {
      if (finished) return;
      finished = true;
      cancelled = true;
      doCut();
      clearAll();
      onDoneRef.current();
    };
    skipRef.current = end;

    // Pre-mount the destination (hidden) once the zoom is under way: the zoom
    // runs on the compositor, so this render does not stall it.
    const raf = requestAnimationFrame(() => {
      startTransition(() => setMountFor(travel));
    });

    const timing = reducedMotion
      ? TRAVEL_REDUCED
      : travel.direction === "in"
        ? TRAVEL_IN
        : TRAVEL_OUT;
    const half2 = timing.total - timing.cut;
    const inward = travel.direction === "in";

    /** Wait (bounded) for the hidden destination to mount and decode. */
    const destinationReady = async (): Promise<HTMLElement | null> => {
      const t0 = performance.now();
      while (!dstRef.current && performance.now() - t0 < 900) {
        await nextFrames(1);
        if (cancelled) return null;
      }
      const dst = dstRef.current;
      if (dst) await Promise.race([decodeImages(dst), wait(260)]);

      return dst;
    };

    const run = async (): Promise<void> => {
      if (typeof src.animate !== "function") {
        end();
        return;
      }
      src.style.willChange = "transform, opacity";

      // ---- Source half ---------------------------------------------------
      let srcAnim: Animation | undefined;
      if (reducedMotion) {
        srcAnim = track(
          src.animate([{ opacity: 1 }, { opacity: 0 }], { duration: timing.cut, fill: "forwards" }),
        );
      } else {
        const o = inward
          ? centreIn(src, placeAnchor(src, travel.place))
          : { x: src.clientWidth / 2, y: Math.min(src.clientHeight, window.innerHeight) * 0.45 };
        src.style.transformOrigin = `${o.x}px ${o.y}px`;
        if (veil) {
          const r = src.getBoundingClientRect();
          veil.style.setProperty("--vx", `${o.x + r.left}px`);
          veil.style.setProperty("--vy", `${o.y + r.top}px`);
        }
        srcAnim = track(
          src.animate(
            inward
              ? [
                  { transform: "scale(1)", opacity: 1, offset: 0 },
                  { opacity: 1, offset: 0.5 },
                  { transform: "scale(1.7)", opacity: 0, offset: 1 },
                ]
              : [
                  { transform: "scale(1)", opacity: 1 },
                  { transform: "scale(0.94)", opacity: 0 },
                ],
            { duration: timing.cut, easing: inward ? EASE_IN : EASE_SOFT, fill: "forwards" },
          ),
        );
        track(
          src.animate(
            inward
              ? ([{ "--travel-others-fade": 1 }, { "--travel-others-fade": 0 }] as Keyframe[])
              : ([{ "--travel-chrome-fade": 1 }, { "--travel-chrome-fade": 0 }] as Keyframe[]),
            { duration: inward ? 250 : 220, easing: EASE_IN, fill: "forwards" },
          ),
        );
        track(
          veil?.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: timing.cut,
            easing: EASE_SOFT,
            fill: "forwards",
          }),
        );
      }

      const [dst] = await Promise.all([
        destinationReady(),
        srcAnim?.finished.catch(() => undefined),
      ]);
      if (cancelled) return;
      if (!dst) {
        end();
        return;
      }

      // ---- The cut: start the destination's entrance (it holds its first
      // frame via fill "backwards"), then reveal it in the same render. ----
      dst.style.willChange = "transform, opacity";
      let dstAnim: Animation | undefined;
      if (reducedMotion) {
        dstAnim = track(
          dst.animate([{ opacity: 0 }, { opacity: 1 }], { duration: half2, fill: "backwards" }),
        );
      } else {
        const d = inward
          ? { x: dst.clientWidth / 2, y: Math.min(dst.clientHeight, window.innerHeight) / 2 }
          : centreIn(dst, placeAnchor(dst, travel.place));
        dst.style.transformOrigin = `${d.x}px ${d.y}px`;
        dstAnim = track(
          dst.animate(
            [
              { transform: inward ? "scale(1.06)" : "scale(1.4)", opacity: 0 },
              { transform: "scale(1)", opacity: 1 },
            ],
            { duration: half2, easing: EASE_OUT, fill: "backwards" },
          ),
        );
        track(
          veil?.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: half2,
            easing: EASE_OUT,
            fill: "forwards",
          }),
        );
        if (inward) {
          track(
            dst.animate(
              [{ "--travel-chrome-fade": 0 }, { "--travel-chrome-fade": 1 }] as Keyframe[],
              { duration: 320, delay: 40, easing: EASE_OUT, fill: "backwards" },
            ),
          );
          const heading = dst.querySelector<HTMLElement>(
            '[data-testid="place-title-block"], [data-testid="place-heading"]',
          );
          track(
            heading?.animate(
              [
                { translate: "0 10px", opacity: 0 },
                { translate: "0 0", opacity: 1 },
              ],
              { duration: 420, delay: 40, easing: EASE_OUT, fill: "backwards" },
            ),
          );
          arrivalCreatures(dst).forEach((el, i) => {
            track(
              el.animate(
                [
                  { translate: "0 10px", opacity: 0 },
                  { translate: "0 0", opacity: 1 },
                ],
                { duration: 340, delay: 90 + i * 45, easing: EASE_OUT, fill: "backwards" },
              ),
            );
          });
        }
      }
      doCut();

      await dstAnim?.finished.catch(() => undefined);
      if (!cancelled) end();
    };

    void run();

    const onKey = (event: KeyboardEvent): void => {
      if (event.repeat || !SKIP_KEYS.has(event.key)) return;
      event.preventDefault();
      end();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", end);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", end);
      clearAll();
      skipRef.current = null;
    };
  }, [travel, reducedMotion]);

  return (
    <>
      {/* Always an array of keyed slots, so the slot of the view we arrive
          at survives the end of the travel (no remount). */}
      {travel === null ? (
        [
          <div key={`slot-${view}`} data-testid="travel-stage" className={SLOT_IN_FLOW}>
            {idle}
          </div>,
        ]
      ) : (
        [
          <div
            key={`slot-${travel.from}`}
            ref={srcRef}
            data-testid={cut ? undefined : "travel-stage"}
            data-travel={travel.direction}
            className={cut ? SLOT_HIDDEN : SLOT_IN_FLOW}
          >
            {from}
          </div>,
          toMounted ? (
            <div
              key={`slot-${travel.to}`}
              ref={dstRef}
              data-testid={cut ? "travel-stage" : undefined}
              data-travel={travel.direction}
              className={cut ? SLOT_IN_FLOW : SLOT_HIDDEN}
              aria-hidden={cut ? undefined : true}
              inert={!cut}
            >
              {to}
            </div>
          ) : null,
        ]
      )}
      {travel ? (
        <div
          aria-hidden="true"
          data-testid="travel-transition"
          data-direction={travel.direction}
          data-place={travel.place}
          data-reduced-motion={reducedMotion ? "true" : "false"}
          className="rg-travel"
          data-theme={theme}
          onPointerDown={skip}
        >
          <div ref={veilRef} className="rg-travel__veil" style={{ opacity: 0 }} />
          {!reducedMotion && fogUrl ? (
            <div
              className="rg-travel__mist"
              data-direction={travel.direction}
              style={{ backgroundImage: `url(${fogUrl})` } as CSSProperties}
            />
          ) : null}
        </div>
      ) : null}
    </>
  );
}
