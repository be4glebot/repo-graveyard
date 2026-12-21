"use client";

/**
 * App-level 404 body. Reads the theme: night keeps "Return to the gate" and
 * "Tour the Haunted Estate"; day shows the garden copy from `lib/day-copy.ts`.
 * Tokens only; no hex colors.
 */

import ThemedButton from "@/components/ui/ThemedButton";
import { edgeCopyFor, edgeTourLabel } from "@/lib/edge-states";
import { EDGE_DAY_COPY } from "@/lib/day-copy";

import { useTheme } from "./ThemeProvider";
import ThemedShell from "./ThemedShell";

export default function AppNotFoundCard() {
  const { theme } = useTheme();
  const copy = edgeCopyFor(theme, "app-not-found");
  const day = theme === "day";
  return (
    <ThemedShell>
      <section className="flex w-full max-w-[380px] flex-col items-center gap-3 day-state-card rounded-md border border-crimson-900 bg-night-sky-mid p-6 text-center">
        <h1 className="m-0 font-heading text-[17px] font-bold uppercase tracking-[2px] text-scene-fg">
          {copy.heading}
        </h1>
        <p className="m-0 max-w-[340px] font-narrative text-[17px] italic leading-[1.45] text-scene-fg-muted">
          {copy.body}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <ThemedButton href="/">
            {day ? EDGE_DAY_COPY.retry : "Return to the gate"}
          </ThemedButton>
          <ThemedButton variant="crimson" href="/estate">
            {edgeTourLabel(theme)}
          </ThemedButton>
        </div>
      </section>
    </ThemedShell>
  );
}
