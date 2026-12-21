/**
 * Item 2: quiet logging and no cached failures in `loadGraveyard`.
 * Network failures log with `console.warn` only, never reach the cache and
 * never leak a token. `server-error` keeps `console.error`.
 *
 * **Validates: Requirements 2.1, 2.3, 3.3, 3.5**
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import fc from "fast-check";

import { TransportError, type GraphqlTransport } from "@/lib/github";
import { loadGraveyard } from "@/lib/graveyard-loader";
import type { CacheClient } from "@/lib/cache";
import { isValidUsername } from "@/lib/username";

afterEach(() => {
  vi.restoreAllMocks();
});

const TOKEN_MESSAGES = [
  "getaddrinfo ENOTFOUND api.github.com " + "ghp_" + "abcdefghijklmnopqrstuvwxyz0123456789",
  "fetch failed " + "github_pat_" + "11ABCDEFG0abcdefghijklmnopqrstuvwxyz",
  "ECONNRESET while sending Authorization: token abc123secret",
];

function networkTransport(message = "fetch failed"): GraphqlTransport {
  return vi.fn(async () => {
    throw new TransportError(message, { status: null, network: true });
  }) as unknown as GraphqlTransport;
}

function okTransport(): GraphqlTransport {
  return vi.fn(async () => ({
    data: {
      repositoryOwner: {
        repositories: {
          totalCount: 0,
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: [],
        },
      },
    } as unknown,
  })) as unknown as GraphqlTransport;
}

function spies() {
  return {
    warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
    error: vi.spyOn(console, "error").mockImplementation(() => {}),
  };
}

function loggedText(...mocks: Array<{ mock: { calls: unknown[][] } }>) {
  return mocks
    .flatMap((m) => m.mock.calls.flat())
    .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
    .join("\n");
}

describe("loadGraveyard network failure logging", () => {
  it("warns once with the login and a detail, never errors, never caches", async () => {
    const { warn, error } = spies();
    const set = vi.fn(async () => "OK");
    const cache: CacheClient = { get: async () => null, set };

    const result = await loadGraveyard("OctoCat", {
      transport: networkTransport("getaddrinfo ENOTFOUND api.github.com"),
      cache,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("network");
    expect(warn).toHaveBeenCalledTimes(1);
    const text = loggedText(warn);
    expect(text).toContain("octocat");
    expect(text).toContain("ENOTFOUND");
    expect(error).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it.each(TOKEN_MESSAGES)("never logs a token (%s)", async (message) => {
    const { warn, error } = spies();
    await loadGraveyard("octocat", {
      transport: networkTransport(message),
      cache: { get: async () => null, set: async () => "OK" },
    });
    const text = loggedText(warn, error);
    expect(text).not.toMatch(/ghp_[A-Za-z0-9]/);
    expect(text).not.toMatch(/github_pat_[A-Za-z0-9]/);
    expect(text).not.toMatch(/token\s+abc123secret/);
    expect(text).not.toContain("abc123secret");
  });

  it("server-error still logs with console.error and not console.warn", async () => {
    const { warn, error } = spies();
    const set = vi.fn(async () => "OK");
    const transport = vi.fn(async () => {
      throw new TransportError("boom", { status: 503 });
    }) as unknown as GraphqlTransport;

    const result = await loadGraveyard("octocat", {
      transport,
      cache: { get: async () => null, set },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("server-error");
    expect(error).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });
});

describe("loadGraveyard never caches or replays failures", () => {
  const validName = fc
    .stringMatching(/^[a-zA-Z0-9]{1,20}$/)
    .filter((s) => isValidUsername(s));

  it("calls the transport once per failing call and never writes the cache", async () => {
    await fc.assert(
      fc.asyncProperty(
        validName,
        fc.integer({ min: 1, max: 5 }),
        async (name, n) => {
          spies();
          const set = vi.fn(async () => "OK");
          const transport = networkTransport();
          const cache: CacheClient = { get: async () => null, set };
          for (let i = 0; i < n; i += 1) {
            const result = await loadGraveyard(name, { transport, cache });
            expect(result.ok).toBe(false);
          }
          expect(transport).toHaveBeenCalledTimes(n);
          expect(set).not.toHaveBeenCalled();
          vi.restoreAllMocks();
        },
      ),
      { numRuns: 30 },
    );
  });

  it("a failed call then a success writes the cache once and returns data", async () => {
    spies();
    const set = vi.fn(async () => "OK");
    const cache: CacheClient = { get: async () => null, set };

    const failed = await loadGraveyard("octocat", {
      transport: networkTransport(),
      cache,
    });
    expect(failed.ok).toBe(false);
    expect(set).not.toHaveBeenCalled();

    const ok = okTransport();
    const success = await loadGraveyard("octocat", { transport: ok, cache });
    expect(success.ok).toBe(true);
    if (success.ok) {
      expect(success.value).toEqual({
        repos: [],
        totalCount: 0,
        truncated: false,
      });
    }
    expect(ok).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledTimes(1);
  });
});
