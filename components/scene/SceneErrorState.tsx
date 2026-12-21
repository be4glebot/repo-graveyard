"use client";

/**
 * Themed error state for the live graveyard routes.
 *
 * Renders inside `ThemedShell` (which already provides the `<main>`), keyed by
 * `LoadError["kind"]`:
 *   - `not-found` / `invalid-username` -> not-found copy, "Try again" (/) and
 *     the tour action.
 *   - `rate-limited` -> locked copy; the countdown shows only when
 *     `resetInMinutes` is defined.
 *   - `server-error` -> its own copy with a `ReloadButton`.
 *   - `network` -> "cannot reach GitHub" copy with a `ReloadButton`.
 * The switch is exhaustive; a new `LoadError` variant fails to compile.
 * Copy comes from `edgeCopyFor` and `edgeTourLabel`, so day reads the day
 * strings from `lib/day-copy.ts` and night is unchanged; no hex colors.
 */

import { edgeCopyFor, edgeTourLabel } from "@/lib/edge-states";
import type { Theme } from "@/lib/theme-art";
import ReloadButton from "@/components/ui/ReloadButton";
import ThemedButton from "@/components/ui/ThemedButton";

import { useTheme } from "./ThemeProvider";
import ThemedShell from "./ThemedShell";

/**
 * Mirrors `LoadError["kind"]` from `lib/github`. Declared locally because this
 * is a client component and must not import the server module, even for types.
 */
type LoadErrorKind =
  | "invalid-username"
  | "not-found"
  | "rate-limited"
  | "server-error"
  | "network";

export interface SceneErrorStateProps {
  kind: LoadErrorKind;
  /** Whole minutes until the rate limit resets, when known. */
  resetInMinutes?: number;
}

const HEADING_CLASS =
  "m-0 font-heading text-[17px] font-bold uppercase tracking-[2px] text-scene-fg";
const BODY_CLASS =
  "m-0 max-w-[340px] font-narrative text-[17px] italic leading-[1.45] text-scene-fg-muted";

function TourAction({ theme, quiet = false }: { theme: Theme; quiet?: boolean }) {
  return (
    <ThemedButton
      variant="crimson"
      href="/estate"
      className={quiet ? "day-btn-quiet" : undefined}
    >
      {edgeTourLabel(theme)}
    </ThemedButton>
  );
}

function Actions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap justify-center gap-2">{children}</div>;
}

function renderPanel(
  kind: LoadErrorKind,
  theme: Theme,
  resetInMinutes?: number,
) {
  switch (kind) {
    case "not-found":
    case "invalid-username": {
      const copy = edgeCopyFor(theme, "not-found");
      return (
        <>
          <h1 className={HEADING_CLASS}>{copy.heading}</h1>
          <p className={BODY_CLASS}>{copy.body}</p>
          <Actions>
            <ThemedButton href="/">Try again</ThemedButton>
            <TourAction theme={theme} />
          </Actions>
        </>
      );
    }
    case "rate-limited": {
      const copy = edgeCopyFor(theme, "rate-limited");
      const minuteWord = resetInMinutes === 1 ? "minute" : "minutes";
      return (
        <>
          <h1 className={HEADING_CLASS}>{copy.heading}</h1>
          <p className={BODY_CLASS}>{copy.body}</p>
          {resetInMinutes !== undefined && (
            <p className={BODY_CLASS}>
              The gates reopen in{" "}
              <strong className="font-normal not-italic text-crimson-200">
                {resetInMinutes} {minuteWord}
              </strong>
              .
            </p>
          )}
          <Actions>
            <TourAction theme={theme} />
          </Actions>
        </>
      );
    }
    case "network":
    case "server-error": {
      const copy = edgeCopyFor(theme, kind);
      return (
        <>
          <h1 className={HEADING_CLASS}>{copy.heading}</h1>
          <p className={BODY_CLASS}>{copy.body}</p>
          <Actions>
            <ReloadButton />
            <TourAction theme={theme} quiet />
          </Actions>
        </>
      );
    }
    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

export default function SceneErrorState({
  kind,
  resetInMinutes,
}: SceneErrorStateProps) {
  const { theme } = useTheme();
  return (
    <ThemedShell>
      <section
        role="alert"
        className="flex w-full max-w-[380px] flex-col items-center gap-3 day-state-card rounded-md border border-crimson-900 bg-night-sky-mid p-6 text-center"
      >
        {renderPanel(kind, theme, resetInMinutes)}
      </section>
    </ThemedShell>
  );
}
