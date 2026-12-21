import type { BusinessItem, SeanceResult, Verdict } from "./seance-schema";

export interface VerdictCopy {
  /** Verdict in words (transcript and screen readers; never colour alone). */
  word: string;
  /** The large word that lands in the chamber. */
  display: string;
  headline: string;
  /** Colour role from app/styles/tokens.css. */
  tone: "candle" | "bone" | "blood";
  /** How the candles answer the verdict. */
  candles: "flare" | "low" | "gutter";
}

export const VERDICT_COPY: Record<Verdict, VerdictCopy> = {
  revive: {
    word: "Revive",
    display: "Revive",
    headline: "It wants to live.",
    tone: "candle",
    candles: "flare",
  },
  finish: {
    word: "Lay to rest",
    display: "Lay to rest",
    headline: "Laid to rest with honour.",
    tone: "bone",
    candles: "low",
  },
  seal: {
    word: "Seal",
    display: "Seal",
    headline: "Letting go is a decision too.",
    tone: "blood",
    candles: "gutter",
  },
};

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isVerdict(value: unknown): value is Verdict {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(VERDICT_COPY, value)
  );
}

/**
 * Plain-text transcript of a séance: voice, cause of death, numbered
 * unfinished business, then the verdict. Empty or absent fields are omitted.
 * Adds only newlines and "N." numbering.
 */
export function buildTranscriptText(result: Partial<SeanceResult>): string {
  const blocks: string[] = [];

  const voice = clean(result?.voice);
  if (voice) blocks.push(voice);

  const cause = clean(result?.causeOfDeath);
  if (cause) blocks.push(cause);

  const items: unknown[] = Array.isArray(result?.unfinishedBusiness)
    ? result.unfinishedBusiness
    : [];
  let n = 0;
  for (const raw of items) {
    if (raw === null || typeof raw !== "object") continue;
    const item = raw as Partial<BusinessItem>;
    const title = clean(item.title);
    const detail = clean(item.detail);
    const evidence = clean(item.evidence);
    if (!title && !detail && !evidence) continue;
    n += 1;
    const lines: string[] = [];
    if (title) lines.push(`${n}. ${title}`);
    else lines.push(`${n}.`);
    if (detail) lines.push(detail);
    if (evidence) lines.push(evidence);
    blocks.push(lines.join("\n"));
  }

  const reason = clean(result?.verdictReason);
  const verdictLines: string[] = [];
  if (isVerdict(result?.verdict)) {
    verdictLines.push(`Verdict: ${VERDICT_COPY[result.verdict].word}`);
  }
  if (reason) verdictLines.push(reason);
  if (verdictLines.length > 0) blocks.push(verdictLines.join("\n"));

  return blocks.join("\n\n");
}
