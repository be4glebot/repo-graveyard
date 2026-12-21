/**
 * Item 1 tests: network failure classification in lib/github.ts.
 * Written before the fix (task 3.1); they fail until task 3.2 lands.
 *
 * Requirements: 2.2, 3.1, 3.2, 3.3
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TransportError,
  createGithubTransport,
  fetchRepos,
  isNetworkFailure,
  type GraphqlTransport,
} from "@/lib/github";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const CODES = [
  "ENOTFOUND",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ECONNRESET",
  "EAI_AGAIN",
  "UND_ERR_CONNECT_TIMEOUT",
] as const;

/** Builds a cause chain where the node at `depth` carries `code`. */
function chainWithCode(code: string, depth: number): unknown {
  let node: Record<string, unknown> = { code, message: "inner" };
  for (let i = 0; i < depth; i += 1) {
    node = { message: "wrapper", cause: node };
  }
  return node;
}

describe("isNetworkFailure", () => {
  for (const code of CODES) {
    for (const depth of [0, 1, 2, 3]) {
      it(`${code} at depth ${depth} is a network failure`, () => {
        expect(isNetworkFailure(chainWithCode(code, depth))).toBe(true);
      });
    }
  }

  it("treats AbortError as a network failure", () => {
    const e = new Error("aborted");
    e.name = "AbortError";
    expect(isNetworkFailure(e)).toBe(true);
  });

  it("matches 'fetch failed' in any case", () => {
    expect(isNetworkFailure(new TypeError("fetch failed"))).toBe(true);
    expect(isNetworkFailure(new TypeError("Fetch Failed"))).toBe(true);
    expect(isNetworkFailure(new Error("FETCH FAILED while reading"))).toBe(true);
  });

  it("returns false when the root has a defined response", () => {
    const e = {
      message: "fetch failed",
      code: "ENOTFOUND",
      response: { status: 500, headers: {}, data: {} },
    };
    expect(isNetworkFailure(e)).toBe(false);
  });

  it("returns false for null, undefined, strings and numbers", () => {
    expect(isNetworkFailure(null)).toBe(false);
    expect(isNetworkFailure(undefined)).toBe(false);
    expect(isNetworkFailure("boring")).toBe(false);
    expect(isNetworkFailure(42)).toBe(false);
  });

  it("does not throw on a cyclic cause and returns false", () => {
    const a: Record<string, unknown> = { message: "a" };
    const b: Record<string, unknown> = { message: "b", cause: a };
    a.cause = b;
    expect(() => isNetworkFailure(a)).not.toThrow();
    expect(isNetworkFailure(a)).toBe(false);
  });
});

describe("fetchRepos with a network transport", () => {
  it("makes one call and returns network with no partial data", async () => {
    let calls = 0;
    const transport: GraphqlTransport = async () => {
      calls += 1;
      throw new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } });
    };
    const result = await fetchRepos("octocat", transport);
    expect(calls).toBe(1);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe("network");
    }
    expect("value" in result).toBe(false);
  });

  it("a TransportError flagged network is not retried", async () => {
    let calls = 0;
    const transport: GraphqlTransport = async () => {
      calls += 1;
      throw new TransportError("down", { status: null, network: true });
    };
    const result = await fetchRepos("octocat", transport);
    expect(calls).toBe(1);
    expect(result.ok === false && result.error.kind).toBe("network");
  });
});

describe("createGithubTransport", () => {
  it("throws a network TransportError when fetch rejects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed", {
          cause: { code: "ENOTFOUND" },
        });
      }),
    );
    const transport = createGithubTransport("test-token");
    const error = await transport("query { viewer { login } }", {}).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(TransportError);
    const te = error as TransportError;
    expect(te.network).toBe(true);
    expect(te.status).toBeNull();
  });

  it("keeps the status and network false for a real 500 with a response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ message: "Server Error" }), {
            status: 500,
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    const transport = createGithubTransport("test-token");
    const error = await transport("query { viewer { login } }", {}).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(TransportError);
    const te = error as TransportError;
    expect(te.status).toBe(500);
    expect(te.network).toBe(false);
  });
});

describe("network detail redaction", () => {
  const secrets = [
    "ghp_" + "abcdefghijklmnopqrstuvwxyz0123456789",
    "github_pat_" + "11ABCDEFG0123456789_abcdefghijklmnop",
    "token abc123secretvalue",
  ];

  for (const secret of secrets) {
    it(`redacts ${secret.slice(0, 8)}...`, async () => {
      const transport: GraphqlTransport = async () => {
        throw new TypeError(`fetch failed ${secret} end`, {
          cause: { code: "ECONNRESET" },
        });
      };
      const result = await fetchRepos("octocat", transport);
      expect(result.ok).toBe(false);
      if (!result.ok && result.error.kind === "network") {
        const detail = result.error.detail ?? "";
        expect(detail).not.toContain(secret);
        expect(detail).not.toContain("abc123secretvalue");
        expect(detail).not.toMatch(/ghp_|github_pat_/);
      } else {
        throw new Error("expected a network error");
      }
    });
  }
});
