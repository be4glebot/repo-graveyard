/**
 * Pure helpers for the graveyard loading card. No clock, no I/O: the caller
 * passes elapsed milliseconds.
 */

export const LOADING_EASE_MS = 20000;
export const LOADING_LINE_MS = 3000;
export const LOADING_NOTE_MS = 8000;
export const LOADING_TARGET = 0.9;

/** Eased bar fill in [0, 0.9]; never reaches 1. Non-finite input gives 0. */
export function easeProgress(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs)) return 0;
  const t = Math.min(1, Math.max(0, elapsedMs / LOADING_EASE_MS));
  return LOADING_TARGET * (1 - (1 - t) * (1 - t));
}

/** Index of the rotating line, always in [0, count - 1] (0 when count < 1). */
export function loadingLineIndex(elapsedMs: number, count: number): number {
  if (!Number.isFinite(elapsedMs) || !Number.isFinite(count) || count < 1) {
    return 0;
  }
  const n = Math.floor(count);
  return Math.floor(Math.max(0, elapsedMs) / LOADING_LINE_MS) % n;
}

/** True once loading has taken long enough to show the slow note. */
export function showSlowNote(elapsedMs: number): boolean {
  return elapsedMs >= LOADING_NOTE_MS;
}
