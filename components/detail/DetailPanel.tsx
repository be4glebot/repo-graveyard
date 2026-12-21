"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { MutableRefObject, RefObject } from "react";
import { createPortal } from "react-dom";
import type { LifecycleState } from "@/lib/lifecycle";
import type { RepoFacts } from "@/lib/lifecycle";
import type { RepoRow } from "@/lib/repoRow";
import { decayWord } from "@/lib/repoDetails/decayWord";
import { explanationLine } from "@/lib/repoDetails/explanationLine";
import { buildGitHubUrl } from "@/lib/repoDetails/githubUrl";
import { homepageDomain, isValidHttpsHomepage } from "@/lib/repoDetails/homepage";
import { useIsCompact } from "@/components/ui/useIsCompact";
import { useTheme } from "@/components/scene/ThemeProvider";
import { RepoBadgeDialog } from "@/components/badge/RepoBadgeDialog";
import ExternalLink from "./ExternalLink";
import Portrait from "./Portrait";
import {
  SeanceButton,
  SeanceProvider,
  SeanceRegion,
} from "@/components/seance/SeanceRegion";

export interface DetailPanelProps {
  /** Pre-written séance for a Haunted Estate repo; only passed when `isFixture`. */
  seanceFixture?: unknown;
  row: RepoRow | undefined;
  owner: string;
  classification: { state: LifecycleState; decayLevel: number | null };
  facts: RepoFacts;
  renderedAt: string;
  isFixture: boolean;
  revivedAt?: string | null;
  onClose: () => void;
  /** Returns the scene root that receives `inert` while the panel is open. */
  getInertTarget?: () => HTMLElement | null;
  /** Alternative to `getInertTarget`: id of the scene root element. */
  sceneRootId?: string;
  /** The element that opened the panel; defaults to `document.activeElement` at open. */
  openerRef?: RefObject<HTMLElement | null>;
  /** Persistent element to focus on close when the opener is gone. */
  getFallbackFocus?: () => HTMLElement | null;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function subscribeMedia(query: string) {
  return (cb: () => void) => {
    if (typeof window.matchMedia !== "function") return () => {};
    const mq = window.matchMedia(query);
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  };
}

function useMedia(query: string, serverValue: boolean): boolean {
  return useSyncExternalStore(
    subscribeMedia(query),
    () =>
      typeof window.matchMedia === "function"
        ? window.matchMedia(query).matches
        : serverValue,
    () => serverValue,
  );
}

const subscribeNoop = () => () => {};

export default function DetailPanel(props: DetailPanelProps) {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  // Lookup miss: render nothing, with no inert and no scroll lock.
  if (!props.row || !isClient) return null;
  return createPortal(<PanelModal {...props} row={props.row} />, document.body);
}

function PanelModal({
  row,
  owner,
  classification,
  facts,
  renderedAt,
  isFixture,
  revivedAt,
  onClose,
  getInertTarget,
  sceneRootId,
  openerRef,
  getFallbackFocus,
  seanceFixture,
}: DetailPanelProps & { row: RepoRow }) {
  const { theme } = useTheme();
  const headingId = useId();
  // Filled by SeanceRegion; Escape asks it first (skip ritual / settle reveal).
  const escapeClaimRef = useRef<(() => boolean) | null>(null);
  const [ritual, setRitual] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const [shown, setShown] = useState(false);
  // Compact (< MOBILE_BREAKPOINT): full-height sheet. Layout classes below use
  // max-[767px]/min-[768px]; this query only picks the slide direction.
  const compact = useIsCompact();
  const reduced = useMedia("(prefers-reduced-motion: reduce)", true);
  const openerRefHolder = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Inert background + scroll lock + focus management for the open lifetime.
  useEffect(() => {
    openerRefHolder.current =
      openerRef?.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);

    const target =
      getInertTarget?.() ??
      (sceneRootId ? document.getElementById(sceneRootId) : null);
    const hadInert = target?.hasAttribute("inert") ?? false;
    target?.setAttribute("inert", "");

    const body = document.body;
    const scrollY = window.scrollY;
    const prev = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `${-scrollY}px`;
    body.style.width = "100%";

    closeRef.current?.focus();
    const raf = requestAnimationFrame(() => setShown(true));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (escapeClaimRef.current?.()) return;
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
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKeyDown, true);
      if (target && !hadInert) target.removeAttribute("inert");
      body.style.overflow = prev.overflow;
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.width = prev.width;
      window.scrollTo(0, scrollY);

      const opener = openerRefHolder.current;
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

  const duration = reduced ? "200ms" : "220ms";
  const hidden = reduced
    ? "none"
    : compact
      ? "translateY(100%)"
      : "translateX(100%)";

  return (
    <div data-theme={theme} className="day-panel fixed inset-0 z-[70]">
      <div
        data-testid="detail-overlay"
        onClick={onClose}
        className="absolute inset-0 bg-ink backdrop-blur-[2px]"
        style={{
          opacity: shown ? 0.55 : 0,
          transition: `opacity ${duration} ease-out`,
        }}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="detail-sheet absolute overflow-y-auto text-bone max-[767px]:inset-0 max-[767px]:h-dvh max-[767px]:w-full max-[767px]:overscroll-contain min-[768px]:right-0 min-[768px]:top-0 min-[768px]:h-full min-[768px]:w-[440px] min-[768px]:max-w-full"
        style={{
          opacity: shown ? 1 : 0,
          transform: shown ? "none" : hidden,
          transition: reduced
            ? `opacity ${duration} ease-out`
            : `opacity ${duration} ease-out, transform ${shown ? "320ms" : "180ms"} ${shown ? "cubic-bezier(0.16, 1, 0.3, 1)" : "ease-in"}`,
        }}
      >
        <SeanceProvider
          key={`${owner}/${row.name}`}
          owner={owner}
          repo={row.name}
          fixture={seanceFixture}
          isFixture={isFixture}
          reduced={reduced}
        >
          {/* Header sits above the ritual layer (z-10) so Close stays usable. */}
          <div className="detail-head">
            <div className="min-w-0">
              <p className="ui-eyebrow">
                {owner}
              </p>
              <h2 id={headingId} className="detail-title">
                {row.name}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close record"
              className="ui-btn ui-btn-ghost h-9 w-9 shrink-0 p-0"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <Portrait
            name={row.name}
            state={classification.state}
            decayLevel={classification.decayLevel}
            ritual={ritual}
          />
          <PanelContent
            row={row}
            owner={owner}
            classification={classification}
            facts={facts}
            renderedAt={renderedAt}
            isFixture={isFixture}
            revivedAt={revivedAt}
            ritual={ritual}
            reduced={reduced}
            onRitualChange={setRitual}
            escapeClaimRef={escapeClaimRef}
          />
        </SeanceProvider>
      </div>
    </div>
  );
}

/** Single fixed fallback for languages with no defined color. */
const FALLBACK_LANGUAGE_COLOR = "var(--color-scene-fg-faint)";

const PILL = "ui-chip";

const STATE_COLOR: Record<string, string> = {
  ghost: "var(--color-spectral)",
  risen: "var(--color-candle)",
  zombie: "var(--color-moss)",
  tombstone: "var(--color-bone)",
  coffin: "var(--color-ash)",
};

/** Section heading, matching the AI region heading and Seance.dc.html. */
const SECTION_HEADING = "ui-eyebrow mb-3";

function count(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : 0;
}

/** "YYYY-MM-DD (3 years ago)" relative to renderedAt; total. */
function relativeDate(iso: string | null, renderedAt: string): string {
  const then = iso ? Date.parse(iso) : NaN;
  const now = Date.parse(renderedAt);
  if (Number.isNaN(then)) return "unknown";
  const date = new Date(then).toISOString().slice(0, 10);
  if (Number.isNaN(now)) return date;
  const days = Math.max(0, Math.floor((now - then) / 86_400_000));
  const years = Math.floor(days / 365);
  const months = Math.floor((days % 365) / 30);
  const ago =
    years > 0
      ? `${years} year${years === 1 ? "" : "s"} ago`
      : months > 0
        ? `${months} month${months === 1 ? "" : "s"} ago`
        : days > 0
          ? `${days} day${days === 1 ? "" : "s"} ago`
          : "today";
  return `${date} (${ago})`;
}

function PanelContent({
  row,
  owner,
  classification,
  facts,
  renderedAt,
  isFixture,
  revivedAt,
  ritual,
  reduced,
  onRitualChange,
  escapeClaimRef,
}: Pick<
  DetailPanelProps,
  "owner" | "classification" | "facts" | "renderedAt" | "isFixture" | "revivedAt"
> & {
  row: RepoRow;
  ritual: boolean;
  reduced: boolean;
  onRitualChange: (active: boolean) => void;
  escapeClaimRef: MutableRefObject<(() => boolean) | null>;
}) {
  const [badgeOpen, setBadgeOpen] = useState(false);
  const badgeOpenerRef = useRef<HTMLButtonElement>(null);
  const description =
    row.description !== null && row.description.trim() !== ""
      ? row.description
      : null;
  const language = row.primaryLanguage;
  const topics = row.topics.slice(0, 5);
  const explanation = explanationLine(
    {
      state: classification.state,
      decayLevel: classification.decayLevel,
      facts,
      revivedAt,
    },
    renderedAt,
  );
  const showHomepage = !isFixture && isValidHttpsHomepage(row.homepageUrl);
  const domain = showHomepage ? homepageDomain(row.homepageUrl) : null;

  return (
    <div className="px-6 pb-8">
      <div data-ritual-dim={ritual ? "" : undefined}>
        <div className="flex flex-wrap justify-center gap-2">
          <span className={PILL} style={{ color: STATE_COLOR[classification.state] }}>
            <span aria-hidden="true" className="ui-dot" />
            <span className="text-bone">{classification.state}</span>
          </span>
          <span className={PILL}>
            {decayWord(classification.state, classification.decayLevel)}
          </span>
          {row.isArchived && <span className={PILL}>Archived</span>}
          {row.isFork && <span className={PILL}>Fork</span>}
        </div>

        <p className="mt-5 text-center font-narrative text-lg italic leading-snug text-bone">
          {explanation}
        </p>

        <p className="mt-4 text-[0.9375rem] leading-relaxed text-ash">
          {description ?? "No epitaph was written."}
        </p>

        {topics.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {topics.map((t, i) => (
              <li key={`${i}-${t}`} className={PILL}>
                {t}
              </li>
            ))}
          </ul>
        )}

        <section aria-label="From GitHub" className="mt-7 border-t border-hairline pt-6">
          <h3 className={SECTION_HEADING}>From GitHub</h3>

          <dl className="detail-stats">
            <div>
              <dt>Stars</dt>
              <dd>{count(row.stargazerCount)}</dd>
            </div>
            <div>
              <dt>Forks</dt>
              <dd>{count(row.forkCount)}</dd>
            </div>
            <div>
              <dt>Open issues</dt>
              <dd>{count(row.openIssueCount)}</dd>
            </div>
          </dl>

          {language && (
            <p className="mt-4 inline-flex items-center gap-2 font-ui text-sm text-bone">
              <span
                aria-hidden="true"
                data-testid="language-dot"
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: language.color ?? FALLBACK_LANGUAGE_COLOR }}
              />
              {language.name}
            </p>
          )}

          <dl className="detail-dates">
            <div>
              <dt>Created</dt>
              <dd>{relativeDate(row.createdAt, renderedAt)}</dd>
            </div>
            <div>
              <dt>Last push</dt>
              <dd>{relativeDate(row.pushedAt, renderedAt)}</dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            {isFixture ? (
              <p className="font-ui text-xs text-dust">
                Sample repository, not on GitHub
              </p>
            ) : (
              <ExternalLink
                href={buildGitHubUrl(owner, row.name)}
                className="ui-btn"
              >
                Open on GitHub
              </ExternalLink>
            )}
            {domain && row.homepageUrl && (
              <ExternalLink href={row.homepageUrl} className="ui-btn ui-btn-ghost">
                {domain}
              </ExternalLink>
            )}
          </div>
        </section>

        <section
          aria-label="Actions"
          data-slot="actions"
          className="mt-7 flex flex-col gap-2 border-t border-hairline pt-6"
        >
          <SeanceButton />
          {!isFixture && (
            <>
              <button
                ref={badgeOpenerRef}
                type="button"
                onClick={() => setBadgeOpen(true)}
                title="Put a small live picture of this repo in your GitHub README"
                className="ui-btn ui-btn-ghost self-start"
              >
                Share this repo
              </button>
              {badgeOpen && (
                <RepoBadgeDialog
                  owner={owner}
                  repo={row.name}
                  onClose={() => setBadgeOpen(false)}
                  openerRef={badgeOpenerRef}
                />
              )}
            </>
          )}
        </section>
      </div>

      <div className="mt-6">
        <SeanceRegion
          owner={owner}
          repo={row.name}
          state={classification.state}
          decayLevel={classification.decayLevel}
          reduced={reduced}
          onRitualChange={onRitualChange}
          escapeClaimRef={escapeClaimRef}
          facts={facts}
          renderedAt={renderedAt}
        />
      </div>
    </div>
  );
}