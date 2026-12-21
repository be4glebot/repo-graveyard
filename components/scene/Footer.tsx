/**
 * Scene footer strip (presentational).
 *
 * The bottom chrome of the scene: the sample-estate plaque aligned to the left
 * edge and the legend/key aligned to the right edge. The strip is a
 * single flex row pinned to the bottom of the scene shell; the parent stacks it
 * below the creature zones (footer z-index above the backdrop, below the
 * header) so it never overlaps any creature's rendered bounds.
 *
 * The plaque only appears for the bundled sample estate: when `mode ===
 * "estate"` it shows the exact brass-plaque text "Sample estate. Enter your own
 * name at the gate."; on the live routes the plaque is omitted and
 * only the legend shows.
 *
 * The legend/key names the five lifecycle states with their scene labels
 * (ghost · risen · zombie · at rest · sealed), matching the Scene_Summary
 * wording so "at rest" = tombstones and "sealed" = coffins read consistently.
 * Per this design the five states are grouped under their four places
 * each place from `PLACES` heads a group listing the scene labels of the
 * states it holds, so the gate shows both "zombie" and "risen" while the three
 * single-state places show one label each. `PLACES` is the single source of
 * truth for the place names and their member states, so the legend and the
 * estate map always tell the same story. It is marked up as a nested list for
 * assistive tech.
 *
 * No interactivity lives here, so this stays a shared / server component (no
 * `"use client"`). All color comes from `@theme` tokens and all type from the
 * scene font tokens — the plaque in the narrative face, the legend in the UI
 * face — with no hardcoded hex.
 */

import Link from "next/link";
import { type LifecycleState } from "@/lib/lifecycle";
import { PLACE_ORDER, PLACES } from "@/lib/estate-view";
import { useTheme } from "@/components/scene/ThemeProvider";
import { countKey, dayCopy, placeNameKey } from "@/lib/day-copy";

/** The scene render modes; the plaque is shown only for the sample estate. */
export type SceneMode = "live" | "estate";

/** Exact brass-plaque copy for the sample estate. */
const ESTATE_PLAQUE_TEXT = "You are touring a sample estate.";

/**
 * Scene label for each lifecycle state. Mirrors the Scene_Summary wording
 * (tombstone → "at rest", coffin → "sealed") so the legend and the summary line
 * stay consistent. The place grouping and display order come from `PLACES` /
 * `PLACE_ORDER`; this map only supplies each state's human label.
 */
const STATE_LABEL: Record<LifecycleState, string> = {
  ghost: "ghost",
  risen: "risen",
  zombie: "zombie",
  tombstone: "at rest",
  coffin: "sealed",
};

export interface FooterProps {
  /**
   * Which scene this footer belongs to. `"estate"` shows the sample-estate
   * plaque; `"live"` (the default) omits it and renders only the legend.
   */
  mode?: SceneMode;
  /** True on the Hub map: caps the notice and legend beside the gate card (desktop). */
  hub?: boolean;
}

export default function Footer({ mode = "live", hub = false }: FooterProps) {
  if (mode !== "estate") return null;
  return (
    <footer
      data-testid="scene-footer"
      data-hub={hub ? "true" : undefined}
      className="pointer-events-none flex w-full items-center px-4 py-3 max-[767px]:hidden"
    >
      <p data-testid="scene-footer-plaque" className="ui-glass pointer-events-auto flex items-center gap-2 px-3 py-1.5 font-ui text-xs text-ash">
        <span className="ui-dot text-candle" aria-hidden="true" />
        {ESTATE_PLAQUE_TEXT}{" "}
        <Link href="/" className="ui-focus text-bone underline decoration-hairline-strong underline-offset-4 hover:decoration-candle">
          Use your own
        </Link>
      </p>
    </footer>
  );
}

export interface SceneLegendProps {
  /** `data-testid` for the legend list. */
  testId: string;
  /** Extra classes (e.g. responsive visibility). */
  className?: string;
}

/** The lifecycle legend list, shared by the desktop footer and the compact menu. */
export function SceneLegend({ testId, className }: SceneLegendProps) {
  const { theme } = useTheme();
  return (
    <ul
      data-testid={testId}
      aria-label="Lifecycle legend"
      className={[
        "day-chrome-plate flex flex-wrap items-start gap-x-4 gap-y-1",
        "font-[family-name:var(--font-ui)] text-xs",
        className ?? "",
      ].join(" ")}
    >
      {PLACE_ORDER.map((placeId) => {
        const place = PLACES[placeId];
        return (
          <li
            key={placeId}
            data-legend-place={placeId}
            className="flex flex-col gap-0.5"
          >
            <span
              className="day-ink-title font-[family-name:var(--font-heading)] uppercase tracking-[1.5px]"
              style={{ color: "var(--color-candle-tan)" }}
            >
              {dayCopy(theme, placeNameKey(placeId))}
            </span>
            <ul className="flex flex-wrap items-center gap-x-2">
              {place.states.map((state) => (
                <li
                  key={state}
                  data-legend-state={state}
                  className="whitespace-nowrap"
                >
                  {theme === "day" ? dayCopy(theme, countKey(state, 1)) : STATE_LABEL[state]}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
