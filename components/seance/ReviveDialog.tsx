"use client";

/**
 * Revive dialog: hands the visitor everything Claude Code needs to pick the
 * repo back up — one primary action (copy the prompt), a REVIVAL.md download
 * and, for real repos, the clone command. Builders run only when an action is
 * activated. No network calls. Opened from inside the séance chamber, so it
 * sits above it (z 120) with its own scrim, 240 ms in / 160 ms out.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  BRIEF_FILE_NAME,
  ESTATE_DEMO_NOTICE,
  buildCloneCommand,
  buildClaudePrompt,
  buildReviveBrief,
  isEstateOwner,
  type ReviveFacts,
} from "@/lib/revive-brief";
import type { SeanceResult } from "@/lib/seance-schema";

export const COPIED_CLONE_MESSAGE = "Copied clone command";
export const COPIED_PROMPT_MESSAGE = "Copied Claude Code prompt";
export const COPY_FAILED_MESSAGE = "Could not copy. Select the text instead.";
export const DOWNLOADED_MESSAGE = `Downloaded ${BRIEF_FILE_NAME}`;
export const DOWNLOAD_FAILED_MESSAGE = "Could not download. Copy the Claude Code prompt instead.";

/** Delay before an object URL is revoked (must stay under 10000 ms). */
const REVOKE_DELAY_MS = 1000;

const FOCUSABLE =
  'button:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const EASE_IN = [0.7, 0, 0.84, 0] as const;

export interface ReviveDialogProps {
  result: SeanceResult;
  facts: ReviveFacts;
  onClose: () => void;
  onAnnounce?: (message: string) => void;
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="5" y="5" width="8.5" height="8.5" rx="1.5" />
      <path d="M3 10.5V3.8C3 3.4 3.4 3 3.8 3h6.7" strokeLinecap="round" />
    </svg>
  );
}

export function ReviveDialog({ result, facts, onClose, onAnnounce }: ReviveDialogProps) {
  const headingId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const frameRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const reduced = useReducedMotion() ?? false;

  const [status, setStatus] = useState("");
  const [copyFailed, setCopyFailed] = useState(false);

  const estate = isEstateOwner(facts.owner);
  const cloneCommand = buildCloneCommand(facts);
  const folder = facts.repo.trim() || "repo";

  useEffect(() => {
    primaryRef.current?.focus();
  }, []);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  // Escape and Tab on window in the capture phase, ahead of the chamber and panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const active = document.activeElement as HTMLElement | null;
      const idx = active ? items.indexOf(active) : -1;
      const next =
        idx === -1 ? (e.shiftKey ? items.length - 1 : 0) : (idx + (e.shiftKey ? -1 : 1) + items.length) % items.length;
      items[next].focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const announce = useCallback(
    (message: string) => {
      setStatus("");
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        setStatus(message);
      });
      onAnnounce?.(message);
    },
    [onAnnounce],
  );

  const copy = useCallback(
    async (build: () => string, okMessage: string) => {
      try {
        await navigator.clipboard.writeText(build());
        announce(okMessage);
      } catch {
        setCopyFailed(true);
        announce(COPY_FAILED_MESSAGE);
      }
    },
    [announce],
  );

  const download = useCallback(() => {
    let url: string | null = null;
    try {
      const blob = new Blob([buildReviveBrief(result, facts)], { type: "text/markdown;charset=utf-8" });
      url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = BRIEF_FILE_NAME;
      a.hidden = true;
      document.body.appendChild(a);
      try {
        a.click();
      } finally {
        a.remove();
      }
      const created = url;
      setTimeout(() => URL.revokeObjectURL(created), REVOKE_DELAY_MS);
      announce(DOWNLOADED_MESSAGE);
    } catch {
      if (url !== null) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          /* nothing to release */
        }
      }
      announce(DOWNLOAD_FAILED_MESSAGE);
    }
  }, [result, facts, announce]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="rv-root">
      <motion.div
        aria-hidden="true"
        data-testid="revive-backdrop"
        className="rv-scrim"
        onClick={() => onClose()}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.24, ease: EASE_OUT } }}
        exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE_IN } }}
      />
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        aria-describedby={descId}
        className="rv-dialog ui-surface"
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: reduced ? 0.2 : 0.24, ease: EASE_OUT } }}
        exit={reduced ? { opacity: 0, transition: { duration: 0.16 } } : { opacity: 0, scale: 0.98, y: 4, transition: { duration: 0.16, ease: EASE_IN } }}
      >
        <header className="rv-head">
          <div>
            <p className="rv-eyebrow">Revive with Claude Code</p>
            <h2 id={headingId} className="rv-title">
              Raise <span className="rv-repo">{facts.repo}</span>
            </h2>
          </div>
          <button type="button" className="ui-btn ui-btn-ghost rv-close" aria-label="Close" onClick={() => onClose()}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <p id={descId} className="rv-lede">
          The prompt hands Claude Code the séance — cause of death, unfinished business, a first task — and asks for a plan
          before it edits anything.
        </p>

        <ol className="rv-steps">
          {estate ? null : (
            <li className="rv-step">
              <span className="rv-step-n">1</span>
              <div className="rv-step-body">
                <span className="rv-step-label">Clone the repo</span>
                <div className="rv-code">
                  <code>{cloneCommand}</code>
                  <button
                    type="button"
                    className="rv-code-copy ui-focus"
                    aria-label="Copy clone command"
                    onClick={() => void copy(() => cloneCommand, COPIED_CLONE_MESSAGE)}
                  >
                    <CopyIcon />
                  </button>
                </div>
              </div>
            </li>
          )}
          <li className="rv-step">
            <span className="rv-step-n">{estate ? 1 : 2}</span>
            <div className="rv-step-body">
              <span className="rv-step-label">
                Save <code className="rv-inline">{BRIEF_FILE_NAME}</code> in the repo root
              </span>
            </div>
          </li>
          <li className="rv-step">
            <span className="rv-step-n">{estate ? 2 : 3}</span>
            <div className="rv-step-body">
              <span className="rv-step-label">Start Claude Code and paste the prompt</span>
              <div className="rv-code">
                <code>
                  cd {folder} &amp;&amp; claude
                </code>
              </div>
            </div>
          </li>
        </ol>

        {estate ? (
          <p data-testid="estate-demo-note" className="rv-note">
            {ESTATE_DEMO_NOTICE}
          </p>
        ) : null}

        <div className="rv-actions">
          <button
            ref={primaryRef}
            type="button"
            className="ui-btn ui-btn-primary ui-btn-lg"
            onClick={() => void copy(() => buildClaudePrompt(result, facts), COPIED_PROMPT_MESSAGE)}
          >
            <CopyIcon />
            Copy Claude Code prompt
          </button>
          <button type="button" className="ui-btn ui-btn-lg rv-secondary" onClick={download}>
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
              <path d="M8 2.5v7.5M4.8 7l3.2 3.2L11.2 7M3 13.5h10" />
            </svg>
            Download {BRIEF_FILE_NAME}
          </button>
        </div>

        <p role="status" aria-live="polite" data-revive-status className="rv-status">
          {status}
        </p>

        {copyFailed ? (
          <div className="rv-fallback">
            {estate ? null : (
              <textarea readOnly aria-label="Clone command" rows={2} value={cloneCommand} className="ui-input rv-textarea" />
            )}
            <textarea
              readOnly
              aria-label="Claude Code prompt"
              rows={8}
              value={buildClaudePrompt(result, facts)}
              className="ui-input rv-textarea"
            />
          </div>
        ) : null}
      </motion.div>
    </div>,
    document.body,
  );
}
