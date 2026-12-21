/**
 * Tests for the four day-theme edge-state strings introduced in lib/day-copy.ts
 * and routed through edgeCopyFor / loadingLabel in lib/edge-states.ts.
 *
 * Night strings are unchanged (covered by other tests); these assert only the
 * day variants. No digits rule and banned-words rule both apply.
 */
import { describe, expect, it } from "vitest";

import { EDGE_DAY_COPY } from "@/lib/day-copy";
import { edgeCopyFor, loadingLabel } from "@/lib/edge-states";

const SCARY = /dead|grave|crypt|zombie|ghost|dark|haunted|sinister|cold/i;

describe("day edge-state copy (four new strings)", () => {
  it("loading label: day template uses 'Opening {user}'s garden…'", () => {
    expect(loadingLabel("octocat", "day")).toBe("Opening octocat's garden…");
    expect(loadingLabel(undefined, "day")).toBe("Opening this garden…");
    expect(loadingLabel("", "day")).toBe("Opening this garden…");
  });

  it("rate-limited: day title and body are present and contain no digits", () => {
    const copy = edgeCopyFor("day", "rate-limited");
    expect(copy.heading).toBe(EDGE_DAY_COPY.rateLimited.heading);
    expect(copy.body).toBe(EDGE_DAY_COPY.rateLimited.body);
    expect(copy.heading).toBe("The garden is resting");
    expect(copy.body).toContain("GitHub");
    expect(copy.heading).not.toMatch(/\d/);
    expect(copy.body).not.toMatch(/\d/);
  });

  it("server-error: day title and body are present and contain no digits", () => {
    const copy = edgeCopyFor("day", "server-error");
    expect(copy.heading).toBe(EDGE_DAY_COPY.serverError.heading);
    expect(copy.body).toBe(EDGE_DAY_COPY.serverError.body);
    expect(copy.heading).toBe("Something went wrong on our end");
    expect(copy.heading).not.toMatch(/\d/);
    expect(copy.body).not.toMatch(/\d/);
  });

  it("empty: day title and body are present and contain no digits", () => {
    const copy = edgeCopyFor("day", "empty");
    expect(copy.heading).toBe(EDGE_DAY_COPY.empty.heading);
    expect(copy.body).toBe(EDGE_DAY_COPY.empty.body);
    expect(copy.heading).toBe("Nothing planted here yet");
    expect(copy.heading).not.toMatch(/\d/);
    expect(copy.body).not.toMatch(/\d/);
  });

  it("all four day strings are free of scary / night-themed words", () => {
    const strings = [
      loadingLabel("x", "day"),
      loadingLabel(undefined, "day"),
      EDGE_DAY_COPY.rateLimited.heading,
      EDGE_DAY_COPY.rateLimited.body,
      EDGE_DAY_COPY.serverError.heading,
      EDGE_DAY_COPY.serverError.body,
      EDGE_DAY_COPY.empty.heading,
      EDGE_DAY_COPY.empty.body,
    ];
    for (const s of strings) {
      expect(s, s).not.toMatch(SCARY);
    }
  });

  it("night paths are unchanged by the day additions", () => {
    // Night falls back to the original EDGE_COPY, not EDGE_DAY_COPY.
    const night = edgeCopyFor("night", "rate-limited");
    expect(night.heading).toBe("The gates are locked for now");
    const nightSE = edgeCopyFor("night", "server-error");
    expect(nightSE.heading).toBe("The spirits lost the thread");
    const nightEmpty = edgeCopyFor("night", "empty");
    expect(nightEmpty.heading).toBe("Nothing buried here yet.");
    // Night loadingLabel is unchanged.
    expect(loadingLabel("octocat")).toBe("Digging up octocat's graveyard…");
    expect(loadingLabel("octocat", "night")).toBe("Digging up octocat's graveyard…");
  });
});
