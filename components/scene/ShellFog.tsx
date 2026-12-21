/**
 * Fog for the themed shell (404, error, loading). Set dressing only: the
 * opacity is fixed and does not encode data. One three-layer `FogVolume` band
 * (soft procedural noise, transform-only drift, paused off-screen) plus a thin
 * low wisp in front. Night only.
 */
"use client";

import { useSyncExternalStore } from "react";

import { useTheme } from "@/components/scene/ThemeProvider";
import FogVolume from "./FogVolume";

export interface ShellFogProps {
  reducedMotion?: boolean;
}

const RM_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeRM(cb: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const q = window.matchMedia(RM_QUERY);
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeRM,
    () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(RM_QUERY).matches,
    () => false,
  );
}

export default function ShellFog({ reducedMotion }: ShellFogProps) {
  const { theme } = useTheme();
  const prefersReduced = usePrefersReducedMotion();
  const still = reducedMotion ?? prefersReduced;
  if (theme === "day") return null;
  return (
    <>
      <FogVolume
        preset="veil"
        height="58%"
        opacity={0.34}
        reducedMotion={still}
        attrs={{ "data-testid": "shell-fog-far" }}
      />
      <FogVolume
        preset="wisp"
        height="26%"
        opacity={0.2}
        reducedMotion={still}
        attrs={{ "data-testid": "shell-fog-near" }}
      />
    </>
  );
}
