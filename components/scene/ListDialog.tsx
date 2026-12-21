"use client";

/**
 * "View as list" dialog: the warm-paper register table, shown over the scene
 * as an accessible modal. Controlled by the parent (Header), which keeps the
 * scene mounted behind it. Focus moves in on open, Tab wraps inside, Escape
 * closes, and focus restoration is left to the parent's opener ref.
 */

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

import type { GraveyardRow } from "@/lib/graveyard-view";
import LightsOnTable from "@/components/scene/LightsOnTable";
import { useTheme } from "@/components/scene/ThemeProvider";

export interface ListDialogProps {
  open: boolean;
  onClose: () => void;
  rows: GraveyardRow[];
  username?: string;
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

const CLOSE_CLASS = "ui-btn ui-btn-ghost shrink-0";

function ListDialogBody({ onClose, rows, username }: Omit<ListDialogProps, "open">) {
  const { theme } = useTheme();
  const headingId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Inert the rest of the page and move focus in.
  useEffect(() => {
    const changed: Element[] = [];
    for (const child of Array.from(document.body.children)) {
      if (child === rootRef.current || child.hasAttribute("inert")) continue;
      child.setAttribute("inert", "");
      changed.push(child);
    }
    closeRef.current?.focus();
    return () => {
      for (const el of changed) el.removeAttribute("inert");
    };
  }, []);

  // Escape and Tab wrapping, captured on window.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const inside = active !== null && root.contains(active);
      if (!inside) {
        e.preventDefault();
        e.stopPropagation();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        e.stopPropagation();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        e.stopPropagation();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return createPortal(
    <div
      ref={rootRef}
      data-theme={theme}
      className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-3 sm:items-center sm:p-6"
    >
      <div
        aria-hidden="true"
        data-testid="list-backdrop"
        className="fixed inset-0 bg-[color:var(--color-scrim)] backdrop-blur-[3px]"
        onClick={() => onClose()}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="ui-surface relative my-auto max-h-[90vh] w-full max-w-[860px] overflow-y-auto p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="ui-eyebrow">The register</p>
            <h2 id={headingId} className="m-0 mt-1 font-heading text-2xl font-semibold tracking-[0.04em] text-bone">
              {username ? `Every project ${username} left behind` : "Every project, all in one place"}
            </h2>
            <p className="mt-1 font-ui text-sm text-ash">
              {rows.length} {rows.length === 1 ? "repository" : "repositories"}, most recently touched first.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={() => onClose()}
            className={CLOSE_CLASS}
          >
            Close
          </button>
        </div>
        <div className="mt-5">
          <LightsOnTable rows={rows} username={username} />
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function ListDialog({ open, ...rest }: ListDialogProps) {
  if (!open || typeof document === "undefined") return null;
  return <ListDialogBody {...rest} />;
}

export { ListDialog };
