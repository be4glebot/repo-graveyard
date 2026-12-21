"use client";

/**
 * Séance region: the launcher in the detail panel and the chamber it opens.
 *
 *   <SeanceProvider owner repo fixture isFixture reduced>
 *     ...Actions section: <SeanceButton />     (opens the chamber)
 *     ...below the facts: <SeanceRegion … />   (mounts the chamber; shows the
 *                                               last verdict once it is closed)
 *   </SeanceProvider>
 *
 * The chamber (SeanceChamber.tsx) is a full-screen portal. It opens whenever
 * a séance starts and stays until closed. Closing mid-ritual abandons the
 * séance; closing during or after the reveal keeps the result, which the
 * panel then summarises with a way back into the transcript.
 *
 * Escape claim: while the chamber is open it handles Escape itself (window,
 * capture phase); the claim also returns true then, so the panel never closes
 * underneath it. With the chamber closed the claim returns false.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
  type RefObject,
} from "react";
import { AnimatePresence } from "framer-motion";
import { useSeance, type UseSeance } from "./useSeance";
import { SeanceControl } from "./SeanceControl";
import SeanceChamber from "./SeanceChamber";
import { VerdictGlyph } from "./ResultParts";
import { ritualLines, type RitualClueFacts } from "@/lib/seance-ritual";
import { VERDICT_COPY } from "@/lib/seance-transcript";

/* ---- Shared hook context -------------------------------------------------- */

interface ChamberControl {
  triggerRef: RefObject<HTMLButtonElement | null>;
  /** Attempt the visitor closed the chamber on (0: none). */
  dismissedFor: number;
  setDismissedFor: (attemptId: number) => void;
  /** Reopened on a finished séance (no replay). */
  reopened: boolean;
  setReopened: (v: boolean) => void;
}

const SeanceContext = createContext<UseSeance | null>(null);
const ChamberContext = createContext<ChamberControl | null>(null);

export function useSeanceContext(): UseSeance {
  const ctx = useContext(SeanceContext);
  if (!ctx) throw new Error("useSeanceContext requires a SeanceProvider");
  return ctx;
}

function useChamberControl(): ChamberControl {
  const ctx = useContext(ChamberContext);
  if (!ctx) throw new Error("useChamberControl requires a SeanceProvider");
  return ctx;
}

export interface SeanceProviderProps {
  owner: string;
  repo: string;
  fixture?: unknown;
  isFixture?: boolean;
  reduced: boolean;
  children: ReactNode;
}

export function SeanceProvider({ owner, repo, fixture, isFixture, reduced, children }: SeanceProviderProps) {
  const seance = useSeance({ owner, repo, fixture, isFixture, reduced });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [dismissedFor, setDismissedFor] = useState(0);
  const [reopened, setReopened] = useState(false);
  const control = useMemo(
    () => ({ triggerRef, dismissedFor, setDismissedFor, reopened, setReopened }),
    [dismissedFor, reopened],
  );
  return (
    <SeanceContext.Provider value={seance}>
      <ChamberContext.Provider value={control}>{children}</ChamberContext.Provider>
    </SeanceContext.Provider>
  );
}

/** The "Hold a séance" control wired to the shared hook (Actions slot). */
export function SeanceButton() {
  const { state, start, again } = useSeanceContext();
  const { triggerRef, setReopened } = useChamberControl();
  const busy = state.phase === "ritual" || state.phase === "revealing";
  const done =
    state.phase === "settled" || state.phase === "veil" || state.phase === "weak" || state.phase === "silent";
  return (
    <SeanceControl
      ref={triggerRef}
      busy={busy}
      again={done}
      onActivate={() => {
        setReopened(false);
        if (done) again();
        else start();
      }}
    />
  );
}

/* ---- Region --------------------------------------------------------------- */

export interface SeanceRegionProps {
  owner: string;
  repo: string;
  /** Lifecycle state of the repo (ghost, risen, zombie, tombstone, coffin). */
  state: string;
  decayLevel?: number | null;
  reduced: boolean;
  /** Real facts for the smoke lines while the spirit gathers (optional). */
  facts?: RitualClueFacts | null;
  /** "Now" for those facts (the page's render time). */
  renderedAt?: string;
  /** Fires true when the ritual starts and false when it ends. */
  onRitualChange?: (active: boolean) => void;
  /** Filled with the Escape claim function while mounted. */
  escapeClaimRef?: MutableRefObject<(() => boolean) | null>;
}

export function SeanceRegion({
  owner,
  repo,
  state: creatureState,
  decayLevel,
  reduced,
  facts,
  renderedAt,
  onRitualChange,
  escapeClaimRef,
}: SeanceRegionProps) {
  const { state, retry, skip, settle, close } = useSeanceContext();
  const { triggerRef, dismissedFor, setDismissedFor, reopened, setReopened } = useChamberControl();
  const { phase, attemptId, result } = state;

  const open = phase !== "idle" && dismissedFor !== attemptId;
  const lines = useMemo(() => ritualLines(repo, facts, renderedAt), [repo, facts, renderedAt]);

  const handleClose = useCallback(() => {
    if (phase === "ritual") {
      close();
      return;
    }
    if (phase === "revealing") settle();
    setDismissedFor(attemptId);
    setReopened(false);
  }, [phase, attemptId, close, settle, setDismissedFor, setReopened]);

  // Escape claim for the panel.
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    if (!escapeClaimRef) return undefined;
    escapeClaimRef.current = () => openRef.current;
    return () => {
      escapeClaimRef.current = null;
    };
  }, [escapeClaimRef]);

  // Tell the parent when the ritual is running.
  const onRitualChangeRef = useRef(onRitualChange);
  useEffect(() => {
    onRitualChangeRef.current = onRitualChange;
  }, [onRitualChange]);
  const ritualActive = phase === "ritual";
  useEffect(() => {
    onRitualChangeRef.current?.(ritualActive);
    return () => {
      if (ritualActive) onRitualChangeRef.current?.(false);
    };
  }, [ritualActive]);

  const summary = !open && phase === "settled" && result ? result : null;
  const verdictCopy = summary ? VERDICT_COPY[summary.verdict] : null;

  return (
    <div data-seance-region="">
      <AnimatePresence>
        {open ? (
          <SeanceChamber
            key="chamber"
            state={state}
            owner={owner}
            repo={repo}
            creature={creatureState}
            decayLevel={decayLevel}
            reduced={reduced}
            lines={lines}
            instant={reopened}
            triggerRef={triggerRef}
            onClose={handleClose}
            onSkip={skip}
            onSettle={settle}
            onRetry={retry}
          />
        ) : null}
      </AnimatePresence>

      {summary && verdictCopy ? (
        <section className="sp-summary ui-surface" aria-label="Last séance" data-tone={verdictCopy.tone}>
          <p className="sp-eyebrow">Last séance</p>
          <p className="sp-verdict">
            <VerdictGlyph verdict={summary.verdict} size={20} />
            <span>{verdictCopy.display}</span>
          </p>
          <p className="sp-reason">{summary.verdictReason}</p>
          <button
            type="button"
            className="ui-btn"
            onClick={() => {
              setReopened(true);
              setDismissedFor(0);
            }}
          >
            Read the transcript
          </button>
        </section>
      ) : null}

      {!open && (phase === "veil" || phase === "weak" || phase === "silent") ? (
        <p className="sp-quiet">
          {phase === "silent"
            ? "The spirits were silent. Hold another séance to try again."
            : "The spirits are resting. Try again later."}
        </p>
      ) : null}
    </div>
  );
}
