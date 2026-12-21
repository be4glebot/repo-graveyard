"use client";

/**
 * Scene top bar: wordmark (home link) / username, the lifecycle counts, a
 * "visit another" search, the lights switch, the list view and Share. Below
 * 768px the controls collapse into a Menu dropdown.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import { GetBadgeDialog } from "@/components/badge/GetBadgeDialog";
import { useHeaderHeightVar } from "@/components/scene/useHeaderHeightVar";
import ListDialog from "@/components/scene/ListDialog";
import SummaryLine from "@/components/ui/SummaryLine";
import Toggle from "@/components/ui/Toggle";
import { useIsCompact } from "@/components/ui/useIsCompact";
import { SHARE_COPY, TOGGLE_COPY, dayCopy, wordmarkFor, type WordmarkPhase } from "@/lib/day-copy";
import type { GraveyardRow } from "@/lib/graveyard-view";
import type { SummaryCounts } from "@/lib/scene-view";
import { USERNAME_MAX_LENGTH, validateUsernameInput } from "@/lib/username";

/** Which scene the header sits above; drives the estate pill. */
export type HeaderMode = "live" | "estate";

export interface HeaderProps {
  /** Rows to summarize; ignored when `counts` is provided. */
  rows?: GraveyardRow[];
  /** Precomputed summary counts; takes precedence over `rows`. */
  counts?: SummaryCounts;
  /** The graveyard owner's username (shown as context). */
  username: string;
  /** Scene mode; "estate" renders the estate pill. */
  mode?: HeaderMode;

  /** Lights-on toggle state and handler (wired to real behavior). */
  lightsOn: boolean;
  onLightsOnChange: (next: boolean) => void;
  /** True while the Lights cutscene plays; the toggle is disabled. */
  lightsDisabled?: boolean;
  /** Live cutscene state so the wordmark swaps at the flash / sunrise. */
  wordmarkPhase?: WordmarkPhase | null;

  /** @deprecated The app has no audio; the Sound toggle was removed. Ignored. */
  soundOn?: boolean;
  /** @deprecated Ignored (no Sound toggle). */
  onSoundChange?: (next: boolean) => void;
}

export default function Header({
  rows,
  counts,
  username,
  mode = "live",
  lightsOn,
  onLightsOnChange,
  lightsDisabled = false,
  wordmarkPhase = null,
}: HeaderProps) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [badgeOpen, setBadgeOpen] = useState(false);
  // The Share dialog is available in both themes (not on the sample estate).
  const badgeAvailable = mode !== "estate" && username !== "";
  const shareLabel = SHARE_COPY.entry[lightsOn ? "day" : "night"];
  const badgeButtonRef = useRef<HTMLButtonElement>(null);
  const badgeMenuItemRef = useRef<HTMLButtonElement>(null);
  const badgeOpenerRef = useRef<HTMLElement | null>(null);

  const [listOpen, setListOpen] = useState(false);
  const listAvailable = rows !== undefined;
  const listButtonRef = useRef<HTMLButtonElement>(null);
  const listMenuItemRef = useRef<HTMLButtonElement>(null);
  const listOpenerRef = useRef<HTMLElement | null>(null);

  const inputId = useId();
  const errorId = useId();
  const panelId = useId();

  const compact = useIsCompact();

  // Widening from compact to desktop closes the menu. Tracked as a
  // transition (not the raw value) so environments without matchMedia still
  // allow the menu to open.
  const [prevCompact, setPrevCompact] = useState(compact);
  if (prevCompact !== compact) {
    setPrevCompact(compact);
    if (!compact) setMenuOpen(false);
  }

  // Measure the site-header wrapper (the header's parent) and publish its
  // height as `--site-header-h` on the scene root while compact.
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const headerElRef = useRef<HTMLElement>(null);
  const wrapperRef = useRef<HTMLElement | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = headerElRef.current;
    wrapperRef.current = el?.parentElement ?? el;
    rootRef.current = el?.closest<HTMLElement>("#scene-root") ?? null;
  }, []);
  useHeaderHeightVar(wrapperRef, compact, rootRef, { always: true });

  // If the layout flips while the dialog is open, the original opener is gone;
  // re-point the opener at whichever control exists now (fallback: Menu button).
  useEffect(() => {
    if (!badgeOpen) return;
    const current = badgeOpenerRef.current;
    if (current && current.isConnected) return;
    badgeOpenerRef.current =
      (compact ? badgeMenuItemRef.current : badgeButtonRef.current) ??
      menuButtonRef.current;
  }, [badgeOpen, compact]);

  useEffect(() => {
    if (!listOpen) return;
    const current = listOpenerRef.current;
    if (current && current.isConnected) return;
    listOpenerRef.current =
      (compact ? listMenuItemRef.current : listButtonRef.current) ??
      menuButtonRef.current;
  }, [listOpen, compact]);

  // Return focus to the opener once the list dialog has closed.
  const wasListOpenRef = useRef(false);
  useEffect(() => {
    if (wasListOpenRef.current && !listOpen) {
      const opener = listOpenerRef.current;
      (opener && opener.isConnected ? opener : menuButtonRef.current)?.focus();
    }
    wasListOpenRef.current = listOpen;
  }, [listOpen]);

  function openList(opener: HTMLElement | null) {
    listOpenerRef.current = opener ?? menuButtonRef.current;
    setListOpen(true);
  }

  const badgeClasses = "ui-btn ui-btn-ghost pointer-events-auto";

  function openBadge(opener: HTMLElement | null) {
    badgeOpenerRef.current = opener ?? menuButtonRef.current;
    setBadgeOpen(true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Empty/invalid submits stay on the current scene, keep the typed text and
    // keep the menu open.
    const check = validateUsernameInput(value);
    if (!check.ok) {
      setError(check.message);
      return;
    }

    // Valid submit navigates to that username's scene and closes the
    // menu.
    setError(null);
    setMenuOpen(false);
    router.push(`/g/${encodeURIComponent(check.username)}`);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && menuOpen) {
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    }
  }

  const hasError = error !== null;

  return (
    <header
      ref={headerElRef}
      data-testid="scene-header"
      onKeyDown={handleKeyDown}
      className="ui-topbar pointer-events-auto relative flex-wrap font-ui text-bone"
    >
      {/* Identity: wordmark (home link) / username, plus the sample pill. */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <h1 className="m-0 flex shrink-0">
          <Link href="/" className="site-wordmark ui-wordmark ui-focus rounded-sm">
            {wordmarkFor(lightsOn ? "day" : "night", wordmarkPhase)}
          </Link>
        </h1>
        {username ? (
          <>
            <span aria-hidden="true" className="text-dust">
              /
            </span>
            <span data-testid="header-username-badge" className="ui-crumb min-w-0 truncate">
              {username}
            </span>
          </>
        ) : null}
        {mode === "estate" ? (
          <span className="ui-pill max-[479px]:hidden">{dayCopy(lightsOn ? "day" : "night", "estate.pill")}</span>
        ) : null}
      </div>

      {/* Counts: inline from 1536px (narrower desktops need the room for the
          username and controls), inside the menu on compact screens. */}
      <div className="hidden min-w-0 min-[1536px]:block">
        <SummaryLine rows={rows} counts={counts} />
      </div>

      <button
        ref={menuButtonRef}
        type="button"
        aria-expanded={menuOpen}
        aria-controls={panelId}
        onClick={() => setMenuOpen((open) => !open)}
        className="ui-btn pointer-events-auto min-[768px]:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
        Menu
      </button>

      {/* Controls: inline at 768px and up; a dropdown panel below that. */}
      <div
        id={panelId}
        className={[
          "items-center gap-2",
          "max-[767px]:absolute max-[767px]:inset-x-0 max-[767px]:top-[calc(100%+0.5rem)] max-[767px]:z-50",
          "max-[767px]:flex-col max-[767px]:items-stretch max-[767px]:gap-3 max-[767px]:p-3",
          "max-[767px]:rounded-[10px] max-[767px]:border max-[767px]:border-hairline max-[767px]:bg-iron/95 max-[767px]:shadow-2xl",
          menuOpen ? "flex" : "max-[767px]:hidden min-[768px]:flex",
        ].join(" ")}
      >
        <div className="min-[768px]:hidden">
          <SummaryLine rows={rows} counts={counts} />
        </div>
        <form onSubmit={handleSubmit} noValidate className="flex items-center gap-1.5">
          <label htmlFor={inputId} className="sr-only">
            {lightsOn ? "Visit another garden" : "Visit another graveyard"}
          </label>
          <input
            id={inputId}
            name="visit-username"
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={USERNAME_MAX_LENGTH}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
            placeholder="GitHub username"
            title={
              lightsOn
                ? "Type any GitHub username to see their garden"
                : "Type any GitHub username to see their graveyard"
            }
            className="ui-input w-40 max-[767px]:flex-1 lg:w-44"
          />
          <button type="submit" className="ui-btn">
            Visit
          </button>
        </form>

        <Toggle
          label={TOGGLE_COPY.lights}
          accessibleName={lightsOn ? TOGGLE_COPY.lightsOn : TOGGLE_COPY.lightsOff}
          pressed={lightsOn}
          onChange={onLightsOnChange}
          disabled={lightsDisabled}
          hint="Lights on shows the same world in daylight. Lights off brings the night back."
        />
        {listAvailable && !compact ? (
          <button
            ref={listButtonRef}
            type="button"
            data-testid="view-list-button"
            onClick={(e) => openList(e.currentTarget)}
            className={badgeClasses}
          >
            List
          </button>
        ) : null}
        {badgeAvailable && !compact ? (
          <button
            ref={badgeButtonRef}
            type="button"
            data-testid="get-badge-button"
            title="Put a small live picture of your graveyard in your GitHub README"
            onClick={(e) => openBadge(e.currentTarget)}
            className={badgeClasses}
          >
            {shareLabel}
          </button>
        ) : null}

        {listAvailable && compact ? (
          <button
            ref={listMenuItemRef}
            type="button"
            data-testid="view-list-menu-item"
            onClick={(e) => openList(e.currentTarget)}
            className="ui-btn w-full"
          >
            View as list
          </button>
        ) : null}

        {badgeAvailable && compact ? (
          <button
            ref={badgeMenuItemRef}
            type="button"
            data-testid="get-badge-menu-item"
            title="Put a small live picture of your graveyard in your GitHub README"
            onClick={(e) => openBadge(e.currentTarget)}
            className="ui-btn w-full"
          >
            {shareLabel}
          </button>
        ) : null}

        {hasError ? (
          <p id={errorId} role="alert" className="font-ui text-sm text-crimson-200">
            {error}
          </p>
        ) : null}
      </div>
      {listAvailable ? (
        <ListDialog
          open={listOpen}
          onClose={() => setListOpen(false)}
          rows={rows}
          username={username}
        />
      ) : null}
      {badgeOpen ? (
        <GetBadgeDialog
          owner={username}
          openerRef={badgeOpenerRef}
          onClose={() => setBadgeOpen(false)}
        />
      ) : null}
    </header>
  );
}
