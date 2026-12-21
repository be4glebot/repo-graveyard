"use client";

/**
 * The séance result, as the chamber reveals it: the spirit's voice (phrase by
 * phrase), the cause line, the exhibits (ledger items with typed evidence
 * chips) and the verdict. Everything is in the DOM from the first frame of
 * the reveal (no layout jumps); `data-on` fades each part in, and the per-item
 * delays come from lib/seance-ritual.ts. Plain text only.
 */

import type { CSSProperties } from "react";
import type { BusinessItem, SeanceResult, Verdict } from "@/lib/seance-schema";
import { classifyEvidence, type EvidenceKind } from "@/lib/seance-display";
import { VERDICT_COPY } from "@/lib/seance-transcript";
import { EXHIBIT_STAGGER_MS, type VoicePhrase } from "@/lib/seance-ritual";
import { buildRepoUrl, isEstateOwner } from "@/lib/revive-brief";

const on = (v: boolean) => (v ? "true" : "false");

/* ---- Voice ---------------------------------------------------------------- */

export function SpiritVoice({
  phrases,
  shown,
  cold,
}: {
  phrases: readonly VoicePhrase[];
  shown: boolean;
  cold: boolean;
}) {
  return (
    <p className="sr-voice" data-on={on(shown)} data-tone={cold ? "cold" : "warm"} data-seance-voice="">
      {phrases.map((p, i) => (
        <span key={i} className="sr-phrase" style={{ "--at": `${p.atMs}ms` } as CSSProperties}>
          {p.text}
        </span>
      ))}
    </p>
  );
}

/* ---- Cause ---------------------------------------------------------------- */

export function CauseLine({ heading, text, shown }: { heading: string; text: string; shown: boolean }) {
  return (
    <section className="sr-cause sr-fade" data-on={on(shown)} aria-label={heading}>
      <h3 className="sr-label">{heading}</h3>
      <p className="sr-cause-text">{text}</p>
    </section>
  );
}

/* ---- Exhibits ------------------------------------------------------------- */

function KindIcon({ kind }: { kind: EvidenceKind }) {
  const common = {
    width: 12,
    height: 12,
    viewBox: "0 0 16 16",
    "aria-hidden": true,
    focusable: false,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
  };
  switch (kind) {
    case "commit":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="2.8" />
          <path d="M1 8h4.2M10.8 8H15" />
        </svg>
      );
    case "issue":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6" />
          <circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case "readme":
      return (
        <svg {...common}>
          <path d="M2 3.5c2-.8 4-.8 6 .6v9c-2-1.4-4-1.4-6-.6zM14 3.5c-2-.8-4-.8-6 .6v9c2-1.4 4-1.4 6-.6z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="3" y="2.5" width="10" height="11" rx="1.5" />
          <path d="M5.5 6h5M5.5 9h3.5" />
        </svg>
      );
  }
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

export function Exhibits({
  items,
  owner,
  repo,
  shown,
  heading = "Unfinished business",
}: {
  items: readonly BusinessItem[];
  owner: string;
  repo: string;
  shown: boolean;
  heading?: string;
}) {
  const live = !isEstateOwner(owner);
  const base = live ? buildRepoUrl({ owner, repo }) : null;
  if (items.length === 0) return null;
  return (
    <section className="sr-exhibits" data-on={on(shown)} aria-label={heading}>
      <h3 className="sr-label sr-fade" data-on={on(shown)}>
        {heading}
      </h3>
      <ol className="sr-ex-list" data-ledger="">
        {items.map((item, i) => {
          const chip = classifyEvidence(item.evidence);
          const href =
            base && chip.kind === "commit"
              ? `${base}/commits`
              : base && chip.kind === "issue"
                ? `${base}/issues`
                : null;
          const chipBody = (
            <>
              <span className="sr-chip-kind">
                <KindIcon kind={chip.kind} />
                {chip.label}
              </span>
              <span className="sr-chip-value">{chip.value}</span>
            </>
          );
          return (
            <li key={i} className="sr-ex" style={{ "--at": `${i * EXHIBIT_STAGGER_MS}ms` } as CSSProperties}>
              <span className="sr-ex-num" aria-hidden="true">
                {ROMAN[i] ?? i + 1}
              </span>
              <div className="sr-ex-body">
                <p className="sr-ex-title">{item.title}</p>
                <p className="sr-ex-detail">{item.detail}</p>
                {href ? (
                  <a className="sr-chip ui-focus" data-kind={chip.kind} href={href} target="_blank" rel="noopener noreferrer">
                    {chipBody}
                  </a>
                ) : (
                  <span className="sr-chip" data-kind={chip.kind}>
                    {chipBody}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ---- Verdict -------------------------------------------------------------- */

export function VerdictGlyph({ verdict, size = 28 }: { verdict: Verdict; size?: number }) {
  if (verdict === "revive") {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="vg">
        <path d="M16 3c1.6 4.4 7 7.6 7 14a7 7 0 0 1-14 0c0-3 1.4-5 2.8-6.4.3 2.1 1.2 3.4 2.6 4.1C13.6 10.6 14.4 6.6 16 3z" fill="currentColor" opacity="0.92" />
        <path d="M16 15c.8 2 3 3.2 3 5.6a3 3 0 0 1-6 0c0-1.6 1.2-2.6 1.6-3.4.4 1 .8 1.4 1.4 1.6-.2-1.3-.6-2.4 0-3.8z" style={{ fill: "var(--sx-core-glyph)" }} opacity="0.9" />
        <path d="M9 29h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
      </svg>
    );
  }
  if (verdict === "finish") {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="vg">
        <path d="M16 12c-2-2.4 2-4 0-6.4S15 2.4 16.4 1.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
        <rect x="12" y="14" width="8" height="12" rx="1" fill="currentColor" opacity="0.85" />
        <path d="M16 14v-2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M8 27.5h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="vg">
      <path
        d="M16 2.5l2.6 1.9 3.2-.2 1.2 3 2.9 1.4-.3 3.2 1.9 2.6-1.9 2.6.3 3.2-2.9 1.4-1.2 3-3.2-.2L16 29.5l-2.6-1.9-3.2.2-1.2-3-2.9-1.4.3-3.2L4.5 16l1.9-2.6-.3-3.2 2.9-1.4 1.2-3 3.2.2z"
        fill="currentColor"
      />
      <circle cx="16" cy="16" r="7.2" fill="none" style={{ stroke: "var(--color-ink)" }} strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M12.6 19.4l6.8-6.8M12.6 12.6l6.8 6.8" style={{ stroke: "var(--color-ink)" }} strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function VerdictBand({
  result,
  shown,
  reasonShown,
}: {
  result: SeanceResult;
  shown: boolean;
  reasonShown: boolean;
}) {
  const copy = VERDICT_COPY[result.verdict];
  return (
    <section className="sr-verdict" data-on={on(shown)} data-tone={copy.tone} data-verdict={result.verdict} aria-label="Verdict">
      <div className="sr-verdict-band" aria-hidden="true" />
      <h3 className="sr-verdict-word">
        <VerdictGlyph verdict={result.verdict} />
        <span>{copy.display}</span>
      </h3>
      <p className="sr-verdict-reason" data-on={on(reasonShown)}>
        {result.verdictReason}
      </p>
    </section>
  );
}
