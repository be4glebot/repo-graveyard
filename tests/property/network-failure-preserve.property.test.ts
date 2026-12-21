/**
 * Preservation properties, defect A (load-error path).
 * Recorded on UNFIXED code; they must PASS before and after the fix.
 * Inputs here are NOT network failures: HTTP-shaped errors, null owners,
 * invalid usernames, cache hits and successes.
 *
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import fc from "fast-check";

import {
  TransportError,
  fetchRepos,
  type GraphqlTransport,
  type LoadError,
} from "@/lib/github";
import { loadGraveyard } from "@/lib/graveyard-loader";
import type { CacheClient } from "@/lib/cache";
import { isValidUsername } from "@/lib/username";

afterEach(() => {
  vi.restoreAllMocks();
});

/** Letters that cannot spell a network code, "fetch failed" or "token". */
const safeText = fc
  .array(fc.constantFrom(..."abcdefgh xyz".split("")), { maxLength: 40 })
  .map((chars) => chars.join(""));

/** Reference copy of the mapping as it exists today. */
function referenceMap(error: unknown): LoadError {
  const collapse = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!(error instanceof TransportError)) {
    const message = error instanceof Error ? error.message : String(error);
    return { kind: "server-error", detail: `unknown error: ${collapse(message)}` };
  }
  if (error.codes.includes("NOT_FOUND")) return { kind: "not-found" };
  if (
    error.status === 403 ||
    error.status === 429 ||
    error.codes.includes("RATE_LIMITED")
  ) {
    const raw = error.headers["x-ratelimit-reset"];
    const seconds = raw === undefined ? NaN : Number(raw);
    return {
      kind: "rate-limited",
      resetAt: Number.isFinite(seconds)
        ? new Date(seconds * 1000).toISOString()
        : null,
    };
  }
  const parts: string[] = [];
  if (error.status !== null) parts.push(`status=${error.status}`);
  if (error.codes.length > 0) parts.push(`codes=${error.codes.join(",")}`);
  const message = collapse(error.message);
  if (message.length > 0) parts.push(`message=${message}`);
  return { kind: "server-error", detail: parts.join(" ") };
}

const statusArb = fc.oneof(
  fc.constant<number | null>(null),
  fc.constantFrom(200, 400, 403, 404, 429),
  fc.integer({ min: 500, max: 599 }),
);
const codesArb = fc.subarray(["NOT_FOUND", "RATE_LIMITED", "FORBIDDEN"]);
const resetArb = fc.option(
  fc.integer({ min: 0, max: 4_000_000_000 }).map(String),
  { nil: undefined },
);

function failing(make: () => unknown) {
  const calls = { n: 0 };
  const transport: GraphqlTransport = async () => {
    calls.n += 1;
    throw make();
  };
  return { transport, calls };
}

describe("non-network errors keep their LoadError", () => {
  it("TransportError maps like the reference and 5xx makes two calls", async () => {
    await fc.assert(
      fc.asyncProperty(
        statusArb,
        codesArb,
        resetArb,
        safeText,
        async (status, codes, reset, message) => {
          const make = () =>
            new TransportError(message, {
              status,
              codes,
              headers: reset === undefined ? {} : { "x-ratelimit-reset": reset },
            });
          const { transport, calls } = failing(make);
          const result = await fetchRepos("octocat", transport);
          expect(result).toEqual({ ok: false, error: referenceMap(make()) });
          const is5xx = status !== null && status >= 500 && status <= 599;
          expect(calls.n).toBe(is5xx ? 2 : 1);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("Octokit-shaped errors that carry a response stay server-error", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 500, max: 599 }),
        safeText,
        async (status, message) => {
          const make = () => {
            const e = new Error(message) as Error & {
              status: number;
              response: unknown;
            };
            e.status = status;
            e.response = { status, headers: {}, data: {} };
            return e;
          };
          const { transport } = failing(make);
          const result = await fetchRepos("octocat", transport);
          expect(result).toEqual({ ok: false, error: referenceMap(make()) });
        },
      ),
      { numRuns: 50 },
    );
  });

  it("a null owner is not-found after one call", async () => {
    const transport: GraphqlTransport = vi.fn(async () => ({
      data: { repositoryOwner: null } as unknown,
    })) as unknown as GraphqlTransport;
    const result = await fetchRepos("ghost", transport);
    expect(result).toEqual({ ok: false, error: { kind: "not-found" } });
    expect(transport).toHaveBeenCalledTimes(1);
  });
});

describe("loader logging and caching", () => {
  it("a real 5xx logs with console.error exactly once and is never cached", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 500, max: 599 }),
        safeText,
        async (status, message) => {
          const error = vi.spyOn(console, "error").mockImplementation(() => {});
          const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
          const set = vi.fn(async () => "OK");
          const cache: CacheClient = { get: async () => null, set };
          const { transport } = failing(
            () => new TransportError(message, { status }),
          );
          const result = await loadGraveyard("octocat", { transport, cache });
          expect(result.ok).toBe(false);
          if (!result.ok) expect(result.error.kind).toBe("server-error");
          expect(error).toHaveBeenCalledTimes(1);
          expect(warn).not.toHaveBeenCalled();
          expect(set).not.toHaveBeenCalled();
          error.mockRestore();
          warn.mockRestore();
        },
      ),
      { numRuns: 25 },
    );
  });

  it("invalid usernames make zero cache and zero transport calls", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ maxLength: 60 }).filter((s) => !isValidUsername(s)),
        async (name) => {
          const get = vi.fn(async () => null);
          const set = vi.fn(async () => "OK");
          const transport = vi.fn(async () => ({ data: {} as unknown }));
          const result = await loadGraveyard(name, {
            transport: transport as unknown as GraphqlTransport,
            cache: { get, set },
          });
          expect(result).toEqual({
            ok: false,
            error: { kind: "invalid-username" },
          });
          expect(get).not.toHaveBeenCalled();
          expect(set).not.toHaveBeenCalled();
          expect(transport).not.toHaveBeenCalled();
        },
      ),
      { numRuns: 100 },
    );
  });

  const validName = fc
    .stringMatching(/^[a-zA-Z0-9]{1,20}$/)
    .filter((s) => isValidUsername(s));

  it("a cache hit makes zero transport calls and never writes", async () => {
    await fc.assert(
      fc.asyncProperty(validName, async (name) => {
        const data = { repos: [], totalCount: 0, truncated: false };
        const set = vi.fn(async () => "OK");
        const transport = vi.fn(async () => ({ data: {} as unknown }));
        const result = await loadGraveyard(name, {
          transport: transport as unknown as GraphqlTransport,
          cache: { get: async () => data, set },
        });
        expect(result).toEqual({ ok: true, value: data });
        expect(transport).not.toHaveBeenCalled();
        expect(set).not.toHaveBeenCalled();
      }),
      { numRuns: 50 },
    );
  });

  it("a success writes the cache once under the lowercased key", async () => {
    await fc.assert(
      fc.asyncProperty(validName, async (name) => {
        const set = vi.fn(async () => "OK");
        const transport = vi.fn(async () => ({
          data: {
            repositoryOwner: {
              repositories: {
                totalCount: 0,
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: [],
              },
            },
          } as unknown,
        }));
        const result = await loadGraveyard(name, {
          transport: transport as unknown as GraphqlTransport,
          cache: { get: async () => null, set },
        });
        expect(result.ok).toBe(true);
        expect(transport).toHaveBeenCalledTimes(1);
        expect(set).toHaveBeenCalledTimes(1);
        expect((set.mock.calls[0] as unknown[])[0]).toBe(
          `graveyard:${name.toLowerCase()}`,
        );
      }),
      { numRuns: 50 },
    );
  });
});
