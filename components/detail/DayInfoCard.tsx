"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { RefObject } from "react";
import { createPortal } from "react-dom";
import { RepoBadgeDialog } from "@/components/badge/RepoBadgeDialog";
import type { RepoRow } from "@/lib/repoRow";
import { buildGitHubUrl } from "@/lib/repoDetails/githubUrl";
import { DAY_CARD_COPY, SHARE_COPY, lastTendedPhrase, starsPhrase } from "@/lib/day-copy";

export interface DayInfoCardProps {
  row: RepoRow | undefined;
  owner: string;
  /** Whole days since the last push, derived by the caller from the injected now. */
  daysQuiet: number;
  onClose: () => void;
  /** Scene root that receives `inert` while the card is open. */
  sceneRootId?: string;
  getInertTarget?: () => HTMLElement | null;
  /** The element that opened the card; defaults to `document.activeElement` at open. */
  openerRef?: RefObject<HTMLElement | null>;
  /** Persistent element to focus on close when the opener is gone. */
  getFallbackFocus?: () => HTMLElement | null;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const subscribeNoop = () => () => {};

/** Read-only day card shown instead of the detail panel when the lights are on. */
export default function DayInfoCard(props: DayInfoCardProps) {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  if (!props.row || !isClient) return null;
  return createPortal(<CardModal {...props} row={props.row} />, document.body);
}

function CardModal({
  row,
  owner,
  daysQuiet,
  onClose,
  sceneRootId,
  getInertTarget,
  openerRef,
  getFallbackFocus,
}: DayInfoCardProps & { row: RepoRow }) {
  const headingId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const openerHolder = useRef<HTMLElement | null>(null);
  const shareRef = useRef<HTMLButtonElement>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    openerHolder.current =
      openerRef?.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);

    const target =
      getInertTarget?.() ??
      (sceneRootId ? document.getElementById(sceneRootId) : null);
    const hadInert = target?.hasAttribute("inert") ?? false;
    target?.setAttribute("inert", "");

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      if (target && !hadInert) target.removeAttribute("inert");
      document.body.style.overflow = prevOverflow;
      const opener = openerHolder.current;
      const dest =
        opener && opener.isConnected ? opener : (getFallbackFocus?.() ?? null);
      try {
        (dest ?? document.body).focus({ preventScroll: true });
      } catch {
        // Focus restore is best effort; never throw during cleanup.
      }
    };
    // Open lifetime only: props captured at open are intentional.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const href = /^https:\/\//i.test(row.url) ? row.url : buildGitHubUrl(owner, row.name);
  const description = row.description?.trim() ? row.description : null;
  const language = row.primaryLanguage?.name ?? null;

  return (
    <div data-theme="day" className="day-panel fixed inset-0 z-[70]">
      <div
        data-testid="day-info-overlay"
        onClick={onClose}
        className="day-backdrop absolute inset-0"
      />
      <div className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none">
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={headingId}
          data-testid="day-info-card"
          className="pointer-events-auto w-full max-w-sm rounded-lg border p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 id={headingId} className="font-heading text-lg break-words">
              {row.name}
            </h2>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={DAY_CARD_COPY.close}
              className="day-info-close inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          {description && <p className="mt-2 text-sm">{description}</p>}
          <ul className="mt-3 space-y-1 font-mono text-sm">
            {language && <li data-testid="day-info-language">{language}</li>}
            <li data-testid="day-info-tended">{lastTendedPhrase(daysQuiet)}</li>
            <li data-testid="day-info-stars">{starsPhrase(row.stargazerCount)}</li>
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="day-chrome-btn inline-block rounded-md border px-3 py-2 text-sm"
            >
              {DAY_CARD_COPY.openOnGitHub}
            </a>
            <button
              ref={shareRef}
              type="button"
              data-testid="day-info-share"
              onClick={() => setShareOpen(true)}
              className="day-chrome-btn inline-flex min-h-11 cursor-pointer items-center rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-day-candle-ring focus-visible:ring-offset-2 focus-visible:ring-offset-day-parchment"
            >
              {SHARE_COPY.cardEntry}
            </button>
          </div>
          {shareOpen && (
            <RepoBadgeDialog
              owner={owner}
              repo={row.name}
              openerRef={shareRef}
              onClose={() => setShareOpen(false)}
            />
          )}
          <p className="mt-4 text-xs italic" data-testid="day-info-hint">
            {DAY_CARD_COPY.hint}
          </p>
        </div>
      </div>
    </div>
  );
}
