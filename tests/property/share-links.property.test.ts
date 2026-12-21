/**
 * Share links and the `?lights=` parameter. Scenes open at night; the
 * daylight ("garden") link carries `lights=on`. Older `lights=off` links still
 * open at night.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { buildShareLinks, parseLightsParam } from "@/lib/share-links";

const ORIGIN = "https://repo-graveyard.example";

describe("buildShareLinks (unit)", () => {
  it("keeps the path, at and repo, and adds lights=on to the garden URL only", () => {
    const r = buildShareLinks(ORIGIN, "/g/octocat", "?at=gate&repo=hello");
    const garden = new URL(r.gardenUrl);
    const graveyard = new URL(r.graveyardUrl);
    expect(graveyard.pathname).toBe("/g/octocat");
    expect(graveyard.searchParams.get("at")).toBe("gate");
    expect(graveyard.searchParams.get("repo")).toBe("hello");
    expect(graveyard.searchParams.has("lights")).toBe(false);
    expect(garden.searchParams.getAll("lights")).toEqual(["on"]);
    expect(garden.searchParams.get("repo")).toBe("hello");
  });

  it("drops any incoming lights value and any other query param", () => {
    const r = buildShareLinks(ORIGIN, "/estate", "?lights=off&utm=1&at=gate");
    const garden = new URL(r.gardenUrl);
    const graveyard = new URL(r.graveyardUrl);
    expect(graveyard.searchParams.has("lights")).toBe(false);
    expect(graveyard.searchParams.has("utm")).toBe(false);
    expect(garden.searchParams.getAll("lights")).toEqual(["on"]);
    expect(garden.searchParams.has("utm")).toBe(false);
  });

  it("works with no query and with a search string lacking the leading ?", () => {
    expect(buildShareLinks(ORIGIN, "/estate", "").graveyardUrl).toBe(`${ORIGIN}/estate`);
    expect(buildShareLinks(ORIGIN, "/estate", "").gardenUrl).toBe(`${ORIGIN}/estate?lights=on`);
    expect(buildShareLinks(ORIGIN, "estate", "at=sky").graveyardUrl).toBe(`${ORIGIN}/estate?at=sky`);
  });
});

describe("buildShareLinks (property)", () => {
  it("returns valid absolute URLs; at/repo round-trip; one lights=on only on the garden URL", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("/estate", "/g/octocat", "/g/a-b/repo-x"),
        fc.option(fc.constantFrom("sky", "gate", "ground", "crypt"), { nil: undefined }),
        fc.option(fc.stringMatching(/^[A-Za-z0-9._-]{1,20}$/), { nil: undefined }),
        fc.array(fc.constantFrom("on", "off", "ON", "x"), { maxLength: 3 }),
        (path, at, repo, lights) => {
          const q = new URLSearchParams();
          if (at) q.set("at", at);
          if (repo) q.set("repo", repo);
          for (const l of lights) q.append("lights", l);
          const r = buildShareLinks(ORIGIN, path, q.toString());
          const garden = new URL(r.gardenUrl);
          const graveyard = new URL(r.graveyardUrl);
          for (const u of [garden, graveyard]) {
            expect(u.origin).toBe(ORIGIN);
            expect(u.pathname).toBe(path);
            expect(u.searchParams.get("at") ?? undefined).toBe(at);
            expect(u.searchParams.get("repo") ?? undefined).toBe(repo);
          }
          expect(graveyard.searchParams.getAll("lights")).toEqual([]);
          expect(garden.searchParams.getAll("lights")).toEqual(["on"]);
        },
      ),
      { numRuns: 200 },
    );
  });
});

describe("parseLightsParam", () => {
  it.each(["on", "ON", "On"])("%s selects day", (v) => {
    expect(parseLightsParam(v)).toBe("day");
  });

  it.each([undefined, "", "off", "OFF", "yes", "1"])("%j opens at night", (v) => {
    expect(parseLightsParam(v)).toBe("night");
  });

  it("only the first array value counts", () => {
    expect(parseLightsParam(["on", "off"])).toBe("day");
    expect(parseLightsParam(["off", "on"])).toBe("night");
    expect(parseLightsParam([])).toBe("night");
  });

  it("is day iff the first value lowercases to on", () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.array(fc.string())), (v) => {
        const first = Array.isArray(v) ? v[0] : v;
        const expected = typeof first === "string" && first.toLowerCase() === "on";
        expect(parseLightsParam(v) === "day").toBe(expected);
      }),
    );
  });
});
