"use client";

/**
 * "Hold a séance": the detail panel's primary control and the chamber's
 * launcher. While a séance runs it uses `aria-disabled="true"` (never the
 * `disabled` attribute) so it stays focusable and ignores clicks. Once a
 * result or fallback is showing it reads "Hold another séance".
 */

import type { MouseEvent, Ref } from "react";

export interface SeanceControlProps {
  /** True while a séance is running (ritual or reveal). */
  busy: boolean;
  /** True once a result or fallback is showing: the control offers another séance. */
  again?: boolean;
  onActivate: () => void;
  ref?: Ref<HTMLButtonElement>;
}

/** Decorative candle glyph; the flame flickers on hover and focus only. */
function CandleGlyph() {
  return (
    <svg viewBox="0 0 12 18" width="12" height="18" aria-hidden="true" focusable="false" className="sc-glyph shrink-0">
      <path className="sc-glyph-flame" d="M6 0.5 C8 3.2 8.4 4.8 6 6.6 C3.6 4.8 4 3.2 6 0.5 Z" style={{ fill: "var(--sx-glyph-flame)" }} />
      <rect x="4" y="7.8" width="4" height="9.7" rx="0.6" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

export function SeanceControl({ busy, again = false, onActivate, ref }: SeanceControlProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (busy) {
      event.preventDefault();
      return;
    }
    onActivate();
  };

  return (
    <button
      ref={ref}
      type="button"
      className="sc-launch ui-btn ui-btn-primary ui-btn-lg"
      aria-disabled={busy ? "true" : undefined}
      aria-label={busy ? "Hold a séance. The circle is open…" : undefined}
      aria-haspopup="dialog"
      onClick={handleClick}
    >
      <CandleGlyph />
      <span>{busy ? "The circle is open…" : again ? "Hold another séance" : "Hold a séance"}</span>
    </button>
  );
}
