/**
 * Themed loading state for /g/[username]. The shell and fog paint in the first
 * frame with the generic line; a Suspense-wrapped client child then reads the
 * pathname and swaps in the username. No spinner.
 */

"use client";

import { Suspense } from "react";
import ThemedShell from "./ThemedShell";
import GraveyardLoadingLabel from "./GraveyardLoadingLabel";
import LoadingCard from "./LoadingCard";
import { LOADING_GENERIC } from "@/lib/edge-states";

export default function GraveyardLoading() {
  return (
    <ThemedShell>
      <Suspense fallback={<LoadingCard label={LOADING_GENERIC} />}>
        <GraveyardLoadingLabel />
      </Suspense>
    </ThemedShell>
  );
}
