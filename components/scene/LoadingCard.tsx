"use client";

import { useTheme } from "./ThemeProvider";
import { useLoadingProgress } from "./useLoadingProgress";
import { useMedia } from "@/components/ui/useMedia";
import { LOADING_COPY } from "@/lib/day-copy";
import {
  easeProgress,
  loadingLineIndex,
  showSlowNote,
} from "@/lib/loading-progress";

const CARD_CLASS =
  "day-state-card flex max-w-full flex-col items-center gap-3 break-words text-center font-narrative text-xl italic text-moon-100 sm:text-2xl";

const REDUCED_FILL = 0.4;

/**
 * Loading card: an optional static label (night only, outside the live region),
 * the rotating line, an indeterminate-looking progress bar and a slow note.
 * The rotating lines come from LOADING_COPY only.
 */
export default function LoadingCard({
  label,
}: {
  label?: string;
}) {
  const { theme } = useTheme();
  const reduced = useMedia("(prefers-reduced-motion: reduce)", true);
  const { elapsedMs } = useLoadingProgress(reduced);

  const lines: readonly string[] = LOADING_COPY.lines[theme];
  const index = reduced ? 0 : loadingLineIndex(elapsedMs, lines.length);
  const fill = reduced ? REDUCED_FILL : easeProgress(elapsedMs);
  const day = theme === "day";

  return (
    <div className={CARD_CLASS}>
      {!day && label ? (
        <p data-testid="loading-label" className="m-0 text-base sm:text-lg">
          {label}
        </p>
      ) : null}
      <div role="status" aria-live="polite" className="flex flex-col gap-2">
        <p className="m-0">{lines[index]}</p>
        {showSlowNote(elapsedMs) ? (
          <p className="m-0 text-base not-italic sm:text-lg">
            {LOADING_COPY.note[theme]}
          </p>
        ) : null}
      </div>
      <div
        role="progressbar"
        aria-label={LOADING_COPY.progressLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={LOADING_COPY.progressText}
        className="h-2 w-full max-w-[260px] overflow-hidden rounded-full border"
        style={{
          backgroundColor: day
            ? "var(--color-day-gold-bg)"
            : "var(--color-night-sky-mid)",
          borderColor: day
            ? "var(--color-day-gold-border)"
            : "var(--color-crimson-900)",
        }}
      >
        <div
          data-testid="loading-fill"
          className="h-full w-full"
          style={{
            backgroundColor: day
              ? "var(--color-day-ink)"
              : "var(--color-crimson-400)",
            transform: `scaleX(${fill})`,
            transformOrigin: "left",
            ...(reduced ? {} : { transition: "transform 250ms linear" }),
          }}
        />
      </div>
    </div>
  );
}
