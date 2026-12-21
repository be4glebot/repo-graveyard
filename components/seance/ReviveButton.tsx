"use client";

/**
 * "Revive with Claude Code": the chamber's primary action for a `revive`
 * verdict. Owns the dialog's open state; closing returns focus here.
 */

import { useCallback, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import type { ReviveFacts } from "@/lib/revive-brief";
import type { SeanceResult } from "@/lib/seance-schema";
import { ReviveDialog } from "./ReviveDialog";

export interface ReviveButtonProps {
  result: SeanceResult;
  facts: ReviveFacts;
  onAnnounce?: (message: string) => void;
  /** Told when the dialog opens and closes (the chamber yields its keys). */
  onOpenChange?: (open: boolean) => void;
}

export function ReviveButton({ result, facts, onAnnounce, onOpenChange }: ReviveButtonProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const handleOpen = useCallback(() => {
    setOpen(true);
    onOpenChange?.(true);
  }, [onOpenChange]);

  const handleClose = useCallback(() => {
    setOpen(false);
    onOpenChange?.(false);
    buttonRef.current?.focus();
  }, [onOpenChange]);

  return (
    <>
      <button ref={buttonRef} type="button" onClick={handleOpen} className="ui-btn ui-btn-primary ui-btn-lg">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false">
          <path d="M12 2c1 3.5 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.2 1.5.8 2.5 1.8 3C10.5 8 11 5 12 2z" />
        </svg>
        <span>Revive with Claude Code</span>
      </button>
      <AnimatePresence>
        {open ? (
          <ReviveDialog key="revive" result={result} facts={facts} onClose={handleClose} onAnnounce={onAnnounce} />
        ) : null}
      </AnimatePresence>
    </>
  );
}

export default ReviveButton;
