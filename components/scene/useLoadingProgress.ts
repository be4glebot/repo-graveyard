"use client";

import { useEffect, useState } from "react";
import { LOADING_NOTE_MS } from "@/lib/loading-progress";

const TICK_MS = 250;

/**
 * Elapsed loading time. Counts ticks instead of reading the clock. Under
 * reduced motion no interval runs; one timeout jumps to the note threshold.
 */
export function useLoadingProgress(reduced: boolean): { elapsedMs: number } {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (reduced) {
      const id = setTimeout(() => setElapsedMs(LOADING_NOTE_MS), LOADING_NOTE_MS);
      return () => clearTimeout(id);
    }
    const id = setInterval(() => setElapsedMs((e) => e + TICK_MS), TICK_MS);
    return () => clearInterval(id);
  }, [reduced]);

  return { elapsedMs };
}
