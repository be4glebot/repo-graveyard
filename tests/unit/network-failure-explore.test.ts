/**
 * Bug condition exploration, defect A (GitHub unreachable).
 * These tests are EXPECTED TO FAIL on unfixed code.
 *
 * Requirements: 1.1, 1.2, 1.3
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchRepos, type GraphqlTransport } from "@/lib/github";
import { loadGraveyard } from "@/lib/graveyard-loader";
import type { CacheClient } from "@/lib/cache";
import { edgeCopy, type EdgeKind } from "@/lib/edge-states";
import { mapLoadError } from "@/lib/graveyard-payload";

afterEach(() => {
  vi.restoreAllMocks();
});

/** What Octokit throws when fetch fails: status 500 with the fetch error as cause. */
function octokitNetworkError(): Error {
  const err = new Error("getaddrinfo ENOTFOUND api.github.com") as Error & {
    status: number;
    cause: unknown;
  };
  err.name = "HttpError";
  err.status = 500;
  err.cause = new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } });
  return err;
}

function failingTransport(make: () => unknown) {
  const calls = { n: 0 };
  const transport: GraphqlTransport = async () => {
    calls.n += 1;
    throw make();
  };
  return { transport, calls };
}

describe("defect A: network failure classification", () => {
  it("ENOTFOUND chain returns kind network after exactly one transport call", async () => {
    const { transport, calls } = failingTransport(octokitNetworkError);
    const result = await fetchRepos("defunkt", transport);
    expect(calls.n).toBe(1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("network");
  });

  it("plain TypeError('fetch failed') returns kind network", async () => {
    const { transport } = failingTransport(() => new TypeError("fetch failed"));
    const result = await fetchRepos("defunkt", transport);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("network");
  });
});

describe("defect A: loader logging and caching", () => {
  it("warns (not errors), never caches and never logs a token", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const set = vi.fn(async () => "OK");
    const cache: CacheClient = { get: async () => null, set };
    const secret = "ghp_" + "SECRETSECRETSECRET1234567890";
    const { transport } = failingTransport(() => {
      const e = octokitNetworkError();
      e.message = `getaddrinfo ENOTFOUND api.github.com token ${secret}`;
      return e;
    });

    const result = await loadGraveyard("defunkt", { transport, cache });

    expect(result.ok).toBe(false);
    expect(warn).toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    const logged = JSON.stringify([...warn.mock.calls, ...error.mock.calls]);
    expect(logged).not.toContain(secret);
  });
});

describe("defect A: copy and mapping", () => {
  it("edgeCopy('network') exists, has no digits and differs from other copy", () => {
    const copy = edgeCopy("network" as EdgeKind);
    expect(copy).toBeDefined();
    expect(`${copy?.heading}${copy?.body}`).not.toMatch(/\d/);
    expect(copy).not.toEqual(edgeCopy("server-error"));
    expect(copy).not.toEqual(edgeCopy("rate-limited"));
  });

  it("mapLoadError(network) equals mapLoadError(server-error)", () => {
    const net = mapLoadError({ kind: "network" } as never, 0);
    expect(net).toEqual(mapLoadError({ kind: "server-error" }, 0));
  });
});
