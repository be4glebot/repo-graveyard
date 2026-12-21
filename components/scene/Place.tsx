"use client";

/**
 * One place link on the estate map (client component).
 *
 * A `Place` is a single keyboard-focusable control that opens its place on
 * activation. It paints the place's
 * glowing plaque — the Cinzel place name, the IM Fell italic count line from
 * `plaqueCopy`, and the place's call-to-action — plus the first 2–3
 * representative creatures taken from the head of `orderForPlace(place, rows)`
 *. The representatives fall directly out of each place's ordering
 * rule, so no separate representative-picking logic is needed: `sky` surfaces
 * the most urgent ghosts, `gate` the risen then the freshest zombies, and
 * `ground`/`crypt` the newest at rest.
 *
 * An empty place (zero rows) stays visible but quieter: it renders no
 * representatives, shows the place's empty copy on the plaque, and stays at
 * opacity 1 with an unlit lantern and desaturated art.
 *
 * The creatures are rendered through the same concrete creature components the
 * scene uses (`Ghost`/`Risen`/`Zombie`/`Tombstone`/`Coffin`), keyed off
 * `row.state`. The representatives are decorative inside the place link, so
 * their own button chrome is suppressed with `pointer-events-none` and the
 * group is `aria-hidden` — the place link carries the accessible name and the
 * interaction.
 *
 * Why a client component: the place is an interactive control that raises
 * selection through a prop callback, so it cannot be a server component.
 */

import { type ComponentType, type CSSProperties, type KeyboardEvent } from "react";

import { type GraveyardRow } from "@/lib/graveyard-view";
import { useTheme } from "@/components/scene/ThemeProvider";
import { dayCopy, placeCtaKey, placeNameKey } from "@/lib/day-copy";
import { type LifecycleState } from "@/lib/lifecycle";
import {
  orderForPlace,
  plaqueCopy,
  PLACES,
  type PlaceId,
} from "@/lib/estate-view";

import Ghost from "@/components/creatures/Ghost";
import Risen from "@/components/creatures/Risen";
import Zombie from "@/components/creatures/Zombie";
import Tombstone from "@/components/creatures/Tombstone";
import Coffin from "@/components/creatures/Coffin";

/**
 * Shared prop shape the five concrete creature components expose (identical to
 * the one `Zone` addresses them through). Each composes the `Creature` shell.
 */
interface ConcreteCreatureProps {
  row: GraveyardRow;
  /**
   * Render the creature as a non-interactive, `aria-hidden` decorative element
   * instead of a focusable button. The representatives on a `Place` plaque use
   * this so they do not nest a `<button>` inside the `Place` link's own
   * `<button>` (an invalid-DOM / hydration error); the `Place` stays the single
   * focusable control and owns the accessible name.
   */
  decorative?: boolean;
}

/** Maps a lifecycle state to the concrete creature component that renders it. */
const CREATURE_BY_STATE: Record<
  LifecycleState,
  ComponentType<ConcreteCreatureProps>
> = {
  ghost: Ghost,
  risen: Risen,
  zombie: Zombie,
  tombstone: Tombstone,
  coffin: Coffin,
};

/** Maximum representative creatures shown on a place plaque. */
const MAX_REPRESENTATIVES = 3;

/**
 * A Landmark is always fully opaque, populated or not. An empty one
 * signals itself through an unlit lantern and a `saturate` filter on its art,
 * never through reduced opacity of the Landmark or its text.
 */
const LANDMARK_OPACITY = 1;
const EMPTY_ART_FILTER = "saturate(0.4)";

export interface PlaceProps {
  /** Which of the four places this link represents. */
  place: PlaceId;
  /** The rows belonging to this place (already `placeOf`-filtered by the map). */
  rows: GraveyardRow[];
  /** Raised with the place id when the link is activated (click / Enter). */
  onEnter: (place: PlaceId) => void;
  /**
   * Extra classes appended to the root `<button>`. The map uses this to carry
   * the per-place absolute positioning (`absolute left-[..] top-[..] z-..`) and
   * `pointer-events-auto`, so each place button is the only clickable element
   * within the otherwise `pointer-events-none` places band.
   */
  className?: string;
  /**
   * Extra inline style merged onto the place button. Used by the travel
   * transition to fade the NON-target places (an `opacity` var) while the view
   * zooms into the target (visual fix r3 travel). Merged AFTER the base opacity
   * so a provided `opacity` wins.
   */
  style?: CSSProperties;
}

export default function Place({
  place,
  rows,
  onEnter,
  className,
  style,
}: PlaceProps) {
  const meta = PLACES[place];
  const { theme } = useTheme();
  const placeName = dayCopy(theme, placeNameKey(place));
  const hasRows = rows.length > 0;

  // Representatives are the head of the place's own ordering; the count is
  // min(3, rowCount), so a populated place always shows at least one and an
  // empty place shows none.
  const ordered = orderForPlace(place, rows);
  const representatives = ordered.slice(0, MAX_REPRESENTATIVES);

  // Count line. The gate is the only place that reports two populations: its
  // zombies in the primary count and the risen in a separate clause, so split
  // the place's rows by state. Every other place ignores the risen count.
  const countLine =
    place === "gate"
      ? plaqueCopy(
          "gate",
          rows.filter((row) => row.state === "zombie").length,
          rows.filter((row) => row.state === "risen").length,
          theme,
        )
      : plaqueCopy(place, rows.length, undefined, theme);
  const ctaText = dayCopy(theme, placeCtaKey(place));

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    // A native button fires click on Enter already, but handle it explicitly so
    // activation is consistent and raised exactly once.
    if (event.key === "Enter") {
      event.preventDefault();
      onEnter(place);
    }
  };

  // The accent drives the plaque border/glow token so the gate reads crimson
  // and the other three gold (no hardcoded hex — tokens only).
  // In day every card, the gate included, uses the warm gold highlight.
  const isDay = theme === "day";
  const crimson = meta.accent === "crimson" && !isDay;

  return (
    <button
      type="button"
      data-testid={`estate-place-${place}`}
      data-place={place}
      data-empty={hasRows ? undefined : "true"}
      aria-label={`${placeName}. ${countLine}. ${ctaText}`}
      onClick={() => onEnter(place)}
      onKeyDown={handleKeyDown}
      style={{
        opacity: LANDMARK_OPACITY,
        ...style,
      }}
      className={[
        "group relative flex cursor-pointer flex-col items-center gap-3",
        "border-0 bg-transparent p-0 text-center",
        // Environment cue (glow / mist lift / torch flicker) comes from the
        // `place-cue-*` classes in globals.css: in <=200 ms, out <=400 ms,
        // static under reduced motion. Pure CSS :hover / :focus-visible, so no
        // pointer listener is attached.
        `place-cue place-cue-${place}`,
        "motion-safe:hover:scale-[1.02] motion-safe:focus-visible:scale-[1.02]",
        "outline-none",
        className ?? "",
      ].join(" ")}
    >
      {/* Representatives: decorative inside the place link, so the group is
          aria-hidden and the creature buttons cannot steal focus/clicks. */}
      <span
        aria-hidden
        data-testid={`estate-place-${place}-representatives`}
        className="estate-reps relative z-[2] pointer-events-none flex min-h-[140px] items-end justify-center gap-2"
        style={hasRows ? undefined : { filter: EMPTY_ART_FILTER }}
      >
        {!hasRows && !isDay && (
          // Unlit lantern: the empty-state mark. Decorative, no glow.
          <span
            data-testid={`estate-place-${place}-lantern`}
            data-lit="false"
            aria-hidden="true"
            className="mb-3 block h-11 w-8 opacity-80"
          >
            <svg viewBox="0 0 32 44" className="h-full w-full" fill="none">
              {/* hanging ring */}
              <circle cx="16" cy="4" r="2.5" stroke="var(--color-iron-500)" strokeWidth="1.5" />
              {/* cap */}
              <path d="M9 12 L16 7 L23 12 Z" fill="var(--color-iron-500)" />
              <rect x="8" y="12" width="16" height="2.5" rx="1" fill="var(--color-iron-500)" />
              {/* dark glass with frame bars */}
              <rect
                x="10"
                y="14.5"
                width="12"
                height="18"
                fill="var(--color-night-sky-mid)"
                stroke="var(--color-iron-500)"
                strokeWidth="1.5"
              />
              <path d="M16 14.5 V32.5" stroke="var(--color-iron-500)" strokeWidth="1" />
              {/* cold wick */}
              <path d="M16 27 V24" stroke="var(--color-iron-500)" strokeWidth="1" strokeLinecap="round" />
              {/* base */}
              <rect x="8" y="32.5" width="16" height="3" rx="1" fill="var(--color-iron-500)" />
              <path d="M11 35.5 L13 39 H19 L21 35.5 Z" fill="var(--color-iron-500)" />
            </svg>
          </span>
        )}
        {representatives.map((row) => {
          const Creature = CREATURE_BY_STATE[row.state];
          // Decorative: non-interactive and aria-hidden, so the representatives
          // never nest a <button> inside this Place link's <button>.
          return <Creature key={row.name} row={row} decorative />;
        })}
      </span>

      {/* Plaque: Cinzel name, IM Fell italic count line, the place CTA. */}
      <span
        data-testid={`estate-place-${place}-plaque`}
        data-accent={crimson ? "blood" : "candle"}
        className="place-plaque relative z-[1] flex w-full max-w-[290px] flex-col items-center gap-1 px-5 py-3.5"
      >
        <span
          data-testid={`estate-place-${place}-name`}
          className="place-plaque-name day-ink-title"
        >
          {placeName}
        </span>
        <span
          data-testid={`estate-place-${place}-count`}
          className="place-plaque-count"
        >
          {countLine}
        </span>
        <span
          data-testid={`estate-place-${place}-cta`}
          className="place-plaque-cta day-ink-link"
        >
          {ctaText}
        </span>
      </span>
    </button>
  );
}
