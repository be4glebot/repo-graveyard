"use client";

/**
 * Return-to-the-gate control (client component).
 *
 * The control in a `PlaceView` that leaves the place and returns to the estate
 * map. It is a native `<button>`, so it is keyboard-focusable and activatable
 * by pointer click and by the Enter and Space keys (the browser fires `click`
 * for both on a button); Space's default page-scroll is suppressed so the view
 * swaps cleanly. On activation it invokes `onReturn`, which `SceneView` wires to
 * set the view back to the map and move focus to the originating place link
 *.
 *
 * Styling is the mock's bordered `.btn` treatment, all from `@theme` tokens.
 */

import { useCallback, type KeyboardEvent } from "react";

export interface ReturnToGateProps {
  /** Raised when the control is activated (click / Enter / Space). */
  onReturn: () => void;
}

export default function ReturnToGate({ onReturn }: ReturnToGateProps) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      // A native button already fires click on Enter/Space; handling the keys
      // explicitly keeps activation consistent and stops Space from scrolling
      // the page out from under the view swap.
      if (
        event.key === "Enter" ||
        event.key === " " ||
        event.key === "Spacebar"
      ) {
        event.preventDefault();
        onReturn();
      }
    },
    [onReturn],
  );

  return (
    <button
      type="button"
      data-testid="return-to-gate"
      title="Back to the map of all places"
      onClick={onReturn}
      onKeyDown={handleKeyDown}
      className="ui-btn pointer-events-auto"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      The estate map
    </button>
  );
}
