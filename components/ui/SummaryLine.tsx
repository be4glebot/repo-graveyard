"use client";

import type { GraveyardRow } from "@/lib/graveyard-view";
import { plural } from "@/lib/estate-view";
import { summaryCounts, type SummaryCounts } from "@/lib/scene-view";
import { useTheme } from "@/components/scene/ThemeProvider";
import { countKey, dayCopy } from "@/lib/day-copy";

export interface SummaryLineProps {
  /** Rows to summarize; ignored when `counts` is provided. */
  rows?: GraveyardRow[];
  /** Precomputed counts; takes precedence over `rows` when both are given. */
  counts?: SummaryCounts;
}

const SEGMENTS: ReadonlyArray<{
  key: keyof Omit<SummaryCounts, "souls">;
  singular: string;
  plural: string;
  color: string;
}> = [
  { key: "ghost", singular: "ghost", plural: "ghosts", color: "var(--color-spectral)" },
  { key: "risen", singular: "risen", plural: "risen", color: "var(--color-candle)" },
  { key: "zombie", singular: "zombie", plural: "zombies", color: "var(--color-moss)" },
  { key: "tombstone", singular: "at rest", plural: "at rest", color: "var(--color-bone)" },
  { key: "coffin", singular: "sealed", plural: "sealed", color: "var(--color-ash)" },
];

/** "12 souls" plus a coloured count per lifecycle state. */
export default function SummaryLine({ rows, counts }: SummaryLineProps) {
  const { theme } = useTheme();
  const resolved: SummaryCounts = counts ?? summaryCounts(rows ?? []);

  return (
    <p data-testid="scene-summary-line" className="ui-summary">
      <span className="ui-summary-total">
        <span className="font-fact text-bone">{resolved.souls}</span>{" "}
        <span>{resolved.souls === 1 ? "soul" : "souls"}</span>
      </span>
      {SEGMENTS.map((segment) => {
        const n = resolved[segment.key];
        return (
          <span key={segment.key} className="ui-summary-item" data-zero={n === 0}>
            <span className="sr-only">{" · "}</span>
            <span aria-hidden="true" className="ui-dot" style={{ color: segment.color }} />
            <span className="font-fact text-bone">{n}</span>{" "}
            <span>
              {theme === "day"
                ? dayCopy(theme, countKey(segment.key, n))
                : plural(n) === ""
                  ? segment.singular
                  : segment.plural}
            </span>
          </span>
        );
      })}
    </p>
  );
}
