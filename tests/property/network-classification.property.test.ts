/**
 * Item 1 properties: isNetworkFailure over random cause chains, and the
 * non-network mapping staying equal to a reference copy.
 * Written before the fix (task 3.1); the first two fail until task 3.2 lands.
 *
 * **Validates: Requirements 2.2, 3.1, 3.2, 3.3**
 */
import { describe, expect, it } from "vitest";
import fc from "fast-check";

import {
  TransportError,
  fetchRepos,
  isNetworkFailure,
  type GraphqlTransport,
  type LoadError,
} from "@/lib/github";

const CODES = [
  "ENOTFOUND",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ECONNRESET",
  "EAI_AGAIN",
  "UND_ERR_CONNECT_TIMEOUT",
] as const;

/** Lower-case letters that cannot spell a code, "fetch failed" or AbortError. */
const noiseText = fc
  .array(fc.constantFrom(..."abcdgh xyz".split("")), { maxLength: 30 })
  .map((chars) => chars.join(""));

/** Builds a chain of `depth` wrappers around a node carrying a network code. */
const chainArb = fc
  .record({
    code: fc.constantFrom(...CODES),
    depth: fc.integer({ min: 0, max: 3 }),
    messages: fc.array(noiseText, { minLength: 4, maxLength: 4 }),
    extraKey: fc.constantFrom("status", "errno", "syscall"),
    extraVal: noiseText,
  })
  .map(({ code, depth, messages, extraKey, extraVal }) => {
    let node: Record<string, unknown> = {
      code,
      message: messages[0],
      [extraKey]: extraVal,
    };
    for (let i = 0; i < depth; i += 1) {
      node = { message: messages[i + 1], cause: node };
    }
    return node;
  });

describe("isNetworkFailure properties", () => {
  it("is true for any chain with a network code at depth 0 to 3", () => {
    fc.assert(
      fc.property(chainArb, (chain) => {
        expect(isNetworkFailure(chain)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it("is false for the same chains when the root has a response", () => {
    fc.assert(
      fc.property(chainArb, (chain) => {
        const withResponse = {
          ...chain,
          response: { status: 500, headers: {}, data: {} },
        };
        expect(isNetworkFailure(withResponse)).toBe(false);
      }),
      { numRuns: 200 },
    );
  });

  it("never throws on arbitrary values", () => {
    fc.assert(
      fc.property(fc.anything(), (value) => {
        expect(() => isNetworkFailure(value)).not.toThrow();
      }),
      { numRuns: 200 },
    );
  });
});

/** Reference copy of the current toLoadError mapping for non-network errors. */
function referenceMap(error: TransportError): LoadError {
  const collapse = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 200);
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

describe("toLoadError for non-network errors", () => {
  it("equals the reference mapping (observed through fetchRepos)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constant<number | null>(null),
          fc.constantFrom(403, 404, 429),
          fc.integer({ min: 500, max: 599 }),
        ),
        fc.subarray(["NOT_FOUND", "RATE_LIMITED"]),
        fc.option(fc.integer({ min: 0, max: 4_000_000_000 }).map(String), {
          nil: undefined,
        }),
        noiseText,
        async (status, codes, reset, message) => {
          const make = () =>
            new TransportError(message, {
              status,
              codes,
              headers: reset === undefined ? {} : { "x-ratelimit-reset": reset },
            });
          const transport: GraphqlTransport = async () => {
            throw make();
          };
          const result = await fetchRepos("octocat", transport);
          expect(result).toEqual({ ok: false, error: referenceMap(make()) });
        },
      ),
      { numRuns: 100 },
    );
  });
});
