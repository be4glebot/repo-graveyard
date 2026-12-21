/**
 * Shared jsdom setup for the séance chamber tests: matchMedia (the chamber
 * and framer-motion read it), and a clipboard stub.
 */
import { vi } from "vitest";
import type { SeanceResult } from "@/lib/seance-schema";
import type { SeanceState } from "@/lib/seance-state";

export function stubMatchMedia(matches: (query: string) => boolean = () => false): void {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: matches(query),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

export function stubClipboard(): ReturnType<typeof vi.fn> {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  return writeText;
}

export const BARROW: SeanceResult = {
  voice:
    "Your last message was a plea for help, and I have limped on holding that merge open ever since. Both sides still insist they are right, and I am rotting between them.",
  causeOfDeath: "A three-way merge begun in a hurry was abandoned with every side still arguing.",
  unfinishedBusiness: [
    {
      title: "The open merge",
      detail: "You asked for help mid-merge and then the line went quiet.",
      evidence: "last commit: begin three-way merge, send help",
    },
    { title: "Seven reports of the same wound", detail: "Seven issues sit unread beside the conflict.", evidence: "open issues: 7" },
  ],
  verdict: "revive",
  verdictReason: "Resolve the merge first, then see which of the seven issues it also closes.",
};

export function stateFor(
  phase: SeanceState["phase"],
  result: SeanceResult | null = BARROW,
): SeanceState {
  const outcome =
    phase === "veil" || phase === "weak" || phase === "silent"
      ? { kind: phase }
      : result
        ? { kind: "ok" as const, result }
        : null;
  return {
    phase,
    attemptId: 1,
    inFlight: phase === "ritual" && !result,
    minElapsed: true,
    skipped: false,
    outcome: outcome as SeanceState["outcome"],
    result: phase === "revealing" || phase === "settled" ? result : null,
  };
}
