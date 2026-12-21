/**
 * Bug condition exploration (property), defect A.
 * EXPECTED TO FAIL on unfixed code.
 *
 * **Validates: Requirements 1.2, 2.2**
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { fetchRepos, type GraphqlTransport } from "@/lib/github";

const CODES = [
  "ENOTFOUND",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ECONNRESET",
  "EAI_AGAIN",
  "UND_ERR_CONNECT_TIMEOUT",
] as const;

/** Builds an error chain with the network code at `depth` (0 to 3). */
function chain(code: string, depth: number, noise: string): Error {
  let node: Record<string, unknown> = { code, message: noise };
  for (let i = 0; i < depth; i += 1) {
    const wrapper = new Error(noise) as Error & { cause?: unknown };
    wrapper.cause = node;
    node = wrapper as unknown as Record<string, unknown>;
  }
  const root = new Error("request failed") as Error & {
    status?: number;
    cause?: unknown;
  };
  root.status = 500;
  root.cause = node;
  return root;
}

describe("network failure property", () => {
  it("any chain with a network code at depth 0..3 maps to network with one call", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...CODES),
        fc.integer({ min: 0, max: 3 }),
        fc.string({ maxLength: 20 }).filter((s) => !/fetch failed/i.test(s)),
        async (code, depth, noise) => {
          let calls = 0;
          const transport: GraphqlTransport = async () => {
            calls += 1;
            throw chain(code, depth, noise);
          };
          const result = await fetchRepos("octocat", transport);
          expect(calls).toBe(1);
          expect(result.ok).toBe(false);
          if (!result.ok) expect(result.error.kind).toBe("network");
        },
      ),
      { numRuns: 50 },
    );
  });
});
