"use client";

/**
 * Pauses an element's looping CSS animations while it is off-screen or the
 * tab is hidden, by toggling `data-loops="paused"` on the element itself (no
 * React state, so no re-render). `app/styles/transitions.css` maps that
 * attribute to `animation-play-state: paused` for the element and its subtree.
 */

import { useEffect, type RefObject } from "react";

export function useLoopPause(ref: RefObject<HTMLElement | null>, enabled = true): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || typeof window === "undefined") return;

    let onScreen = true;
    const apply = (): void => {
      const hidden = document.visibilityState === "hidden";
      if (hidden || !onScreen) el.setAttribute("data-loops", "paused");
      else el.removeAttribute("data-loops");
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) onScreen = entry.isIntersecting;
          apply();
        },
        { rootMargin: "64px" },
      );
      io.observe(el);
    }
    document.addEventListener("visibilitychange", apply);
    apply();
    return () => {
      io?.disconnect();
      document.removeEventListener("visibilitychange", apply);
      el.removeAttribute("data-loops");
    };
  }, [ref, enabled]);
}
