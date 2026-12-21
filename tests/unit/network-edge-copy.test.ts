/**
 * Item 3 (network copy and payload mapping) tests for the
 * day-mode-light-and-load-errors spec.
 *
 * Requirements: 2.2, 3.3, 3.7
 */
import { describe, expect, it } from "vitest";

import { edgeCopy } from "@/lib/edge-states";
import { mapLoadError } from "@/lib/graveyard-payload";

describe("edgeCopy('network')", () => {
  const copy = edgeCopy("network");

  it("has the in-character heading", () => {
    expect(copy.heading).toBe("The spirits cannot reach GitHub");
  });

  it("names GitHub in the body", () => {
    expect(copy.body).toContain("GitHub");
  });

  it("contains no digits (no hard-coded dates or counts)", () => {
    expect(copy.heading).not.toMatch(/\d/);
    expect(copy.body).not.toMatch(/\d/);
  });

  it("differs from server-error and rate-limited copy", () => {
    for (const other of ["server-error", "rate-limited"] as const) {
      const o = edgeCopy(other);
      expect(copy.heading).not.toBe(o.heading);
      expect(copy.body).not.toBe(o.body);
    }
  });

  it("has non-empty heading and body", () => {
    expect(copy.heading.trim().length).toBeGreaterThan(0);
    expect(copy.body.trim().length).toBeGreaterThan(0);
  });
});

describe("mapLoadError network", () => {
  it("returns the same 502 server-error response as server-error", () => {
    const now = Date.parse("2026-01-01T00:00:00Z");
    const network = mapLoadError({ kind: "network" }, now);
    expect(network).toEqual({ status: 502, body: { error: "server-error" } });
    expect(network).toEqual(mapLoadError({ kind: "server-error" }, now));
  });

  it("never forwards the detail", () => {
    const now = Date.parse("2026-01-01T00:00:00Z");
    const res = mapLoadError({ kind: "network", detail: "ENOTFOUND secret" }, now);
    expect(JSON.stringify(res)).not.toContain("ENOTFOUND");
  });
});
