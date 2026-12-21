/**
 * Pure helpers for the Share dialog and the `?lights=` URL parameter.
 * No I/O, no clock, no React.
 */
import { resolveSiteUrl } from "@/lib/site-meta";
import type { Theme } from "@/lib/theme-art";

export interface ShareLinks {
  /** The same page in daylight (`lights=on`). */
  gardenUrl: string;
  /** The page as the visitor sees it by default (night). */
  graveyardUrl: string;
}

/**
 * Build the two share URLs. Keeps the path and only the `at` and `repo`
 * query params, drops any incoming `lights`, and adds `lights=on` to the
 * garden URL. Deterministic; never throws.
 */
export function buildShareLinks(
  siteOrigin: string,
  pathname: string,
  search: string,
): ShareLinks {
  const base = resolveSiteUrl(siteOrigin);
  const url = new URL(base.origin);
  try {
    url.pathname = pathname.startsWith("/") ? pathname : `/${pathname}`;
  } catch {
    /* keep the root path */
  }

  const incoming = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of ["at", "repo"] as const) {
    const value = incoming.get(key);
    if (value !== null) kept.set(key, value);
  }

  const withQuery = (params: URLSearchParams): string => {
    const q = params.toString();
    return `${url.origin}${url.pathname}${q ? `?${q}` : ""}`;
  };

  const garden = new URLSearchParams(kept);
  garden.set("lights", "on");
  return { gardenUrl: withQuery(garden), graveyardUrl: withQuery(kept) };
}

/**
 * Scenes open at night. `day` only when the first `lights` value is `on`
 * (case-insensitive); `lights=off` from older links still means night.
 */
export function parseLightsParam(value: string | string[] | undefined): Theme {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" && first.toLowerCase() === "on" ? "day" : "night";
}
