"use client";

/**
 * "Copy transcript": writes the plain transcript to the clipboard and
 * announces the outcome through `onAnnounce`. Never disables, so a failed
 * copy can be retried.
 */

import { useState } from "react";
import { buildTranscriptText } from "@/lib/seance-transcript";
import type { SeanceResult } from "@/lib/seance-schema";

export const COPY_SUCCESS_MESSAGE = "Transcript copied.";
export const COPY_FAILURE_MESSAGE = "Could not copy. Select the text instead.";

export interface CopyTranscriptButtonProps {
  result: SeanceResult;
  onAnnounce: (message: string) => void;
  className?: string;
}

export function CopyTranscriptButton({ result, onAnnounce, className = "ui-btn ui-btn-lg" }: CopyTranscriptButtonProps) {
  const [copied, setCopied] = useState(false);
  const handleClick = async () => {
    try {
      await navigator.clipboard.writeText(buildTranscriptText(result));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      onAnnounce(COPY_SUCCESS_MESSAGE);
    } catch {
      onAnnounce(COPY_FAILURE_MESSAGE);
    }
  };

  return (
    <button type="button" className={className} onClick={() => void handleClick()}>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        {copied ? (
          <path d="M3 8.5l3.2 3L13 4.5" />
        ) : (
          <>
            <rect x="5" y="5" width="8.5" height="8.5" rx="1.5" />
            <path d="M3 10.5V3.8C3 3.4 3.4 3 3.8 3h6.7" />
          </>
        )}
      </svg>
      {copied ? "Copied" : "Copy transcript"}
    </button>
  );
}
