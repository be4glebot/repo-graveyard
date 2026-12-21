"use client";

import { useId } from "react";

export interface ToggleProps {
  /** Current on/off state. */
  pressed: boolean;
  /** Called with the next state when the control is activated. */
  onChange: (next: boolean) => void;
  /** Visible label (e.g. "Lights"). */
  label: string;
  /** Accessible name; defaults to `label`. Use it to announce the current state. */
  accessibleName?: string;
  /** Optional id for the control; auto-generated when omitted. */
  id?: string;
  /** Plain-words explanation, exposed as a tooltip and an accessible description. */
  hint?: string;
  /** Blocks activation (e.g. while the lights cutscene plays). */
  disabled?: boolean;
}

/** Sun/moon switch. `pressed` = lights on (day). Native button, role="switch". */
export default function Toggle({
  pressed,
  onChange,
  label,
  accessibleName,
  id,
  hint,
  disabled = false,
}: ToggleProps) {
  const generatedId = useId();
  const hintId = `${generatedId}-hint`;
  const controlId = id ?? generatedId;

  return (
    <>
      {hint ? (
        <span id={hintId} className="sr-only">
          {hint}
        </span>
      ) : null}
      <button
        type="button"
        id={controlId}
        role="switch"
        aria-checked={pressed}
        disabled={disabled}
        aria-label={accessibleName ?? label}
        aria-describedby={hint ? hintId : undefined}
        title={hint}
        onClick={() => {
          if (!disabled) onChange(!pressed);
        }}
        data-testid="styled-toggle"
        data-on={pressed}
        className="ui-btn ui-lights-toggle"
      >
        <span aria-hidden="true" className="ui-lights-track">
          <span className="ui-lights-knob">
            {pressed ? (
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />
                <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                <path d="M20 14.6A8.5 8.5 0 0 1 9.4 4a8.5 8.5 0 1 0 10.6 10.6z" />
              </svg>
            )}
          </span>
        </span>
        <span>{label}</span>
      </button>
    </>
  );
}
