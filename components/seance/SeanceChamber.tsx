"use client";

/**
 * The séance chamber: a full-screen modal (portal to document.body) where the
 * ritual and the result play out. Three fixed zones — the spirit glass at the
 * top, the spirit's voice in the middle, the candle ledge with the verdict at
 * the bottom — so nothing jumps while the reveal runs.
 *
 * The shell (this file's default export) owns the dialog semantics: focus
 * trap, Escape, inert background, focus return. `ChamberBody` is keyed by
 * attempt and owns the choreography (lib/seance-ritual.ts has the numbers).
 *
 * Strict order of the reveal: hush → voice → cause → exhibits → candles react
 * → verdict word → actions. The verdict is never in view before the voice.
 */

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { motion } from "framer-motion";
import type { SeanceState } from "@/lib/seance-state";
import { causeHeading } from "@/lib/seance-schema";
import { VERDICT_COPY } from "@/lib/seance-transcript";
import { isEstateOwner } from "@/lib/revive-brief";
import {
  BURN_DOWN_AFTER_MS,
  REVEAL_BEATS,
  SMOKE_LINE_MS,
  SMOKE_START_MS,
  candleArc,
  candleReaction,
  centreOutOrder,
  reactionDelays,
  roomWarmth,
  revealTimeline,
  voicePlan,
  type RevealBeat,
} from "@/lib/seance-ritual";
import { CandleArc } from "./CandleArc";
import type { CandleReact } from "./Candle";
import { SpiritGlass } from "./SpiritGlass";
import { CauseLine, Exhibits, SpiritVoice, VerdictBand } from "./ResultParts";
import { ReviveSlot } from "./ReviveSlot";
import { CopyTranscriptButton } from "./CopyTranscriptButton";

const FOCUSABLE =
  'button:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

const EASE_INOUT = [0.65, 0, 0.35, 1] as const;

/* ---- Small hooks ---------------------------------------------------------- */

function subscribeCompact(cb: () => void): () => void {
  const mq = window.matchMedia("(max-width: 640px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function useCompact(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia("(max-width: 640px)").matches,
    () => false,
  );
}

/* ---- Props ---------------------------------------------------------------- */

export interface SeanceChamberProps {
  state: SeanceState;
  owner: string;
  repo: string;
  creature: string;
  decayLevel?: number | null;
  reduced: boolean;
  /** Smoke lines for the wait (real facts first). */
  lines: readonly string[];
  /** Opened on a séance that already finished: no replay. */
  instant: boolean;
  /** The control that opened the chamber; focus returns here. */
  triggerRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  onSkip: () => void;
  onSettle: () => void;
  onRetry: () => void;
}

/* ---- Shell ---------------------------------------------------------------- */

export default function SeanceChamber(props: SeanceChamberProps) {
  const { state, repo, triggerRef, onClose, onSettle } = props;
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const reviveOpen = useRef(false);

  const latest = useRef({ phase: state.phase, onClose, onSettle });
  useEffect(() => {
    latest.current = { phase: state.phase, onClose, onSettle };
  });

  // Focus, inert background (the detail panel) and focus return.
  useEffect(() => {
    const trigger = triggerRef?.current ?? null;
    const panel = trigger?.closest<HTMLElement>('[role="dialog"]') ?? null;
    const hadInert = panel?.hasAttribute("inert") ?? false;
    panel?.setAttribute("inert", "");
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      if (panel && !hadInert) panel.removeAttribute("inert");
      // The chamber's DOM is already gone here, so focus can move at once.
      if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [triggerRef]);

  // Keys on window, capture phase: ahead of the detail panel's handlers.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (reviveOpen.current) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (latest.current.phase === "revealing") latest.current.onSettle();
        else latest.current.onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      e.preventDefault();
      e.stopPropagation();
      if (items.length === 0) return;
      const active = document.activeElement as HTMLElement | null;
      const idx = active ? items.indexOf(active) : -1;
      const next =
        idx === -1 ? (e.shiftKey ? items.length - 1 : 0) : (idx + (e.shiftKey ? -1 : 1) + items.length) % items.length;
      items[next].focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // A body that remounts (new attempt) may drop focus; keep it inside.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const root = dialogRef.current;
      if (root && !root.contains(document.activeElement)) closeRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [state.attemptId, state.phase]);

  const setReviveOpen = useCallback((open: boolean) => {
    reviveOpen.current = open;
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <motion.div
      className="sc-root"
      data-reduced={props.reduced ? "true" : undefined}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: props.reduced ? 0.2 : 0.36, ease: EASE_INOUT } }}
      exit={{ opacity: 0, transition: { duration: 0.22, ease: EASE_INOUT } }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="sc-dialog"
        data-seance-chamber=""
      >
        <header className="sc-head">
          <div className="sc-title-wrap">
            <p className="sc-eyebrow">Séance</p>
            <h2 id={titleId} className="sc-title">
              {repo}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="ui-btn ui-btn-ghost sc-close"
            onClick={() => onClose()}
            aria-label="Close séance"
          >
            <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <ChamberBody key={state.attemptId} {...props} onReviveOpenChange={setReviveOpen} />
      </div>
    </motion.div>,
    document.body,
  );
}

/* ---- Body: the choreography ---------------------------------------------- */

type Outcome = "none" | "result" | "veil" | "weak" | "silent";

function outcomeOf(state: SeanceState): Outcome {
  switch (state.phase) {
    case "revealing":
    case "settled":
      return state.result ? "result" : "none";
    case "veil":
    case "weak":
    case "silent":
      return state.phase;
    default:
      return "none";
  }
}

const beatIndex = (b: RevealBeat): number => REVEAL_BEATS.indexOf(b);
const LAST_BEAT = REVEAL_BEATS.length - 1;

function ChamberBody({
  state,
  owner,
  repo,
  creature,
  decayLevel,
  reduced,
  lines,
  instant,
  onClose,
  onSkip,
  onSettle,
  onRetry,
  onReviveOpenChange,
}: SeanceChamberProps & { onReviveOpenChange: (open: boolean) => void }) {
  const compact = useCompact();
  const count = compact ? 5 : 7;
  const candles = useMemo(() => candleArc(count, repo), [count, repo]);
  const outcome = outcomeOf(state);
  const result = state.result;
  const [settledAtMount] = useState(
    () => instant || (state.phase !== "ritual" && state.phase !== "revealing"),
  );

  /* Ritual clock --------------------------------------------------------- */
  const [litCount, setLitCount] = useState(0);
  const [smokeIdx, setSmokeIdx] = useState(-1);
  const [burning, setBurning] = useState(false);

  useEffect(() => {
    if (settledAtMount || reduced) return undefined;
    const timers: ReturnType<typeof setTimeout>[] = [];
    centreOutOrder(count).forEach((_, k) => {
      const c = candles.find((x) => x.igniteOrder === k);
      if (!c) return;
      timers.push(setTimeout(() => setLitCount((n) => Math.max(n, k + 1)), c.igniteAtMs));
    });
    timers.push(setTimeout(() => setSmokeIdx(0), SMOKE_START_MS));
    timers.push(setTimeout(() => setBurning(true), BURN_DOWN_AFTER_MS));
    return () => timers.forEach(clearTimeout);
  }, [candles, count, reduced, settledAtMount]);

  // Cycle the smoke lines while we wait.
  const ritual = state.phase === "ritual";
  useEffect(() => {
    if (!ritual || smokeIdx < 0 || lines.length === 0) return undefined;
    const id = setTimeout(() => setSmokeIdx((i) => i + 1), SMOKE_LINE_MS);
    return () => clearTimeout(id);
  }, [ritual, smokeIdx, lines.length]);

  /* Reveal timeline ------------------------------------------------------ */
  const voice = useMemo(() => voicePlan(result?.voice ?? ""), [result?.voice]);
  const [rawBeat, setBeat] = useState(() => (settledAtMount && outcome === "result" ? LAST_BEAT : -1));
  const revealStarted = useRef(settledAtMount);

  const onSettleRef = useRef(onSettle);
  useEffect(() => {
    onSettleRef.current = onSettle;
  });

  useEffect(() => {
    if (state.phase !== "revealing" || revealStarted.current || !result) return undefined;
    revealStarted.current = true;
    const tl = revealTimeline(result.voice, result.unfinishedBusiness.length, reduced);
    if (tl.doneMs === 0) {
      onSettleRef.current();
      return undefined;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    REVEAL_BEATS.forEach((b, i) => {
      timers.push(setTimeout(() => setBeat((cur) => Math.max(cur, i)), tl[b]));
    });
    timers.push(setTimeout(() => onSettleRef.current(), tl.doneMs));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase]);

  // Settled early (Escape, Close or Skip), opened finished, or reduced motion:
  // the whole result in one crossfade.
  const jumpToEnd =
    outcome === "result" && (settledAtMount || reduced || (state.phase === "settled" && rawBeat < LAST_BEAT));
  const beat = jumpToEnd ? LAST_BEAT : rawBeat;
  const jumped = jumpToEnd;
  const allLit = settledAtMount || reduced || outcome !== "none";
  const litCountShown = allLit ? count : litCount;

  /* Failure states: candles react, then the message ---------------------- */
  const [failShown, setFailShown] = useState(settledAtMount);
  const failing = outcome === "veil" || outcome === "weak" || outcome === "silent";
  useEffect(() => {
    if (!failing || failShown) return undefined;
    const id = setTimeout(() => setFailShown(true), reduced ? 0 : 700);
    return () => clearTimeout(id);
  }, [failing, failShown, reduced]);

  /* Derived visuals ------------------------------------------------------- */
  const at = (b: RevealBeat) => beat >= beatIndex(b);
  const verdictCopy = result ? VERDICT_COPY[result.verdict] : null;

  const react: CandleReact = candleReaction(
    outcome === "result" && result
      ? { kind: "result", verdict: result.verdict }
      : failing
        ? { kind: outcome as "veil" | "weak" | "silent" }
        : null,
    at("react"),
  );
  const reactDelays = useMemo(() => reactionDelays(count, react), [count, react]);

  const lit = candles.map((c) => c.igniteOrder < litCountShown);
  const litShare = litCountShown / count;
  const warmth = roomWarmth(react, litShare);

  let presence = 0.35 + 0.35 * Math.min(1, litShare);
  if (outcome === "result" && at("hush")) presence = 1;
  if (react === "gutter") presence = 0.5;
  if (react === "low") presence = 0.72;
  if (react === "snuff") presence = 0.25;

  const lean = outcome === "result" && at("hush") && !at("react") && !jumped;
  const smokeInGlass = ritual && smokeIdx >= 0;
  const smokeLine = ritual && smokeIdx >= 0 && lines.length > 0 ? lines[smokeIdx % lines.length] : null;

  /* Auto-scroll the middle zone as new beats land ------------------------ */
  const middleRef = useRef<HTMLDivElement | null>(null);
  const userScrolled = useRef(false);
  useEffect(() => {
    const el = middleRef.current;
    if (!el || userScrolled.current || jumped || beat < beatIndex("cause")) return;
    const target = beat >= beatIndex("exhibits") ? el.querySelector<HTMLElement>(".sr-exhibits") : el.querySelector<HTMLElement>(".sr-cause");
    if (!target) return;
    // Follow the newest beat down, but never past its own top: in the wide
    // two-column result the exhibits start beside the voice, and scrolling to
    // their bottom would hide the voice and cause of death.
    const bottom = target.offsetTop + target.offsetHeight - el.clientHeight + 24;
    const next = Math.min(bottom, Math.max(0, target.offsetTop - 16));
    if (next > el.scrollTop && typeof el.scrollTo === "function") el.scrollTo({ top: next, behavior: reduced ? "auto" : "smooth" });
  }, [beat, jumped, reduced]);

  /* Announcements --------------------------------------------------------- */
  const [announcement, setAnnouncement] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  useEffect(() => {
    let text = "";
    if (state.phase === "ritual") text = `Lighting the candles for ${repo}.`;
    else if (state.phase === "settled" && result && verdictCopy) text = `The spirit has spoken. Verdict: ${verdictCopy.word}.`;
    else if (state.phase === "veil") text = "The veil is too thin right now.";
    else if (state.phase === "weak") text = "The spirits are spent for today.";
    else if (state.phase === "silent") text = "The spirits are silent.";
    const id = requestAnimationFrame(() => setAnnouncement(text));
    return () => cancelAnimationFrame(id);
  }, [state.phase, repo, result, verdictCopy]);

  const announceCopy = useCallback((message: string) => {
    setCopyStatus("");
    requestAnimationFrame(() => setCopyStatus(message));
  }, []);

  const estate = isEstateOwner(owner);
  const cold = creature === "ghost" || creature === "risen";
  const stageStyle = { "--lit": warmth.toFixed(3) } as CSSProperties;

  return (
    <div
      className="sc-stage"
      style={stageStyle}
      data-phase={state.phase}
      data-outcome={outcome}
      data-beat={beat >= 0 ? REVEAL_BEATS[beat] : "ritual"}
      data-jump={jumped ? "true" : undefined}
      data-verdict={result?.verdict}
      data-react={react}
    >
      <div className="sc-warmth" aria-hidden="true" />
      <div className="sc-flare" aria-hidden="true" />

      <div className="sc-glass-zone">
        <SpiritGlass
          state={creature}
          decayLevel={decayLevel}
          presence={presence}
          smoke={smokeInGlass}
          reduced={reduced}
        />
      </div>

      <div
        ref={middleRef}
        className="sc-middle"
        onWheel={() => {
          userScrolled.current = true;
        }}
        onTouchMove={() => {
          userScrolled.current = true;
        }}
      >
        <div className="sc-middle-inner">
          {outcome === "none" ? (
            <div className="sc-smoke-line" aria-hidden="true">
              {smokeLine ? (
                <span key={smokeIdx} className="sc-smoke-text">
                  {smokeLine}
                </span>
              ) : null}
            </div>
          ) : null}

          {outcome === "result" && result ? (
            <div className="sc-result">
              <SpiritVoice phrases={voice.phrases} shown={at("voice")} cold={cold} />
              <CauseLine heading={causeHeading(creature)} text={result.causeOfDeath} shown={at("cause")} />
              <Exhibits
                items={result.unfinishedBusiness}
                owner={owner}
                repo={repo}
                shown={at("exhibits")}
                heading={result.verdict === "finish" ? "What it leaves behind" : "Unfinished business"}
              />
            </div>
          ) : null}

          {failing ? <FailureMessage kind={outcome as "veil" | "weak" | "silent"} shown={failShown} /> : null}
        </div>
      </div>

      <div className="sc-altar">
        <CandleArc
          candles={candles}
          lit={lit}
          instant={settledAtMount || reduced}
          react={react}
          reactDelays={reactDelays}
          lean={lean}
          burning={burning && ritual}
          gusts={ritual || (outcome === "result" && !at("react")) || react === "flare"}
          reduced={reduced}
          seed={repo}
        />

        <div className="sc-verdict-zone">
          {outcome === "result" && result ? (
            <>
              <VerdictBand result={result} shown={at("verdict")} reasonShown={at("verdict")} />
              <div className="sc-actions" data-on={at("actions") ? "true" : "false"} inert={!at("actions")}>
                <ReviveSlot
                  result={result}
                  facts={{ owner, repo, state: creature }}
                  onAnnounce={announceCopy}
                  onOpenChange={onReviveOpenChange}
                />
                <CopyTranscriptButton result={result} onAnnounce={announceCopy} className="ui-btn ui-btn-lg" />
                <button type="button" className="ui-btn ui-btn-ghost ui-btn-lg" onClick={() => onClose()}>
                  Close
                </button>
              </div>
              {state.phase === "revealing" && !at("verdict") ? (
                <button type="button" className="ui-btn ui-btn-ghost sc-skip" onClick={() => onSettle()}>
                  Skip to the verdict
                </button>
              ) : null}
            </>
          ) : null}

          {failing ? (
            <div className="sc-actions" data-on={failShown ? "true" : "false"}>
              {outcome === "silent" ? (
                <button type="button" className="ui-btn ui-btn-primary ui-btn-lg" onClick={() => onRetry()}>
                  Light the candles again
                </button>
              ) : estate ? null : (
                <Link href="/estate" className="ui-btn ui-btn-lg">
                  Tour the sample estate
                </Link>
              )}
              <button type="button" className="ui-btn ui-btn-ghost ui-btn-lg" onClick={() => onClose()}>
                Close
              </button>
            </div>
          ) : null}

          {outcome === "none" && !state.skipped && state.outcome?.kind === "ok" ? (
            <button type="button" className="ui-btn ui-btn-ghost sc-skip" onClick={() => onSkip()}>
              Skip the ritual
            </button>
          ) : null}
        </div>
      </div>

      <p className="sc-foot">
        {estate
          ? "A sample séance from the Haunted Estate. Real ones are channelled by Claude from a repo’s public commits, issues and README."
          : "Channelled by Claude from this repo’s public commits, issues and README."}
      </p>

      <p className="sr-only" aria-live="polite" data-seance-status="">
        {announcement}
      </p>
      <p className="sr-only" aria-live="polite" data-seance-copy-status="">
        {copyStatus}
      </p>
    </div>
  );
}

/* ---- Failure states ------------------------------------------------------- */

const FAILURE_COPY = {
  veil: {
    title: "The veil is too thin right now",
    body: "You’ve called on a lot of spirits this hour. Let the candles cool for a while, then try again.",
  },
  weak: {
    title: "The spirits are spent for today",
    body: "Tonight’s séances have used up their shared budget. The facts and the record still work; the voice returns after midnight UTC.",
  },
  silent: {
    title: "The spirits are silent",
    body: "The candles guttered before anything answered. It may have been the network, or the spirit had nothing to say. Try once more.",
  },
} as const;

function FailureMessage({ kind, shown }: { kind: keyof typeof FAILURE_COPY; shown: boolean }) {
  const copy = FAILURE_COPY[kind];
  return (
    <div className="sc-fail sr-fade" data-on={shown ? "true" : "false"} data-seance-state={kind}>
      <h3 className="sc-fail-title">{copy.title}</h3>
      <p className="sc-fail-body">{copy.body}</p>
    </div>
  );
}
