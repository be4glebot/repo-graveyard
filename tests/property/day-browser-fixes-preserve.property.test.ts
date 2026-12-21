/**
 * Preservation property for the day-mode browser fixes (spec
 * `day-mode-browser-fixes`, task 2): the Markdown and HTML snippets for any
 * badge input, both styles and both targets, keep the current shape. The
 * expected strings are built here independently of `buildBadgeSnippets`.
 *
 * **Validates: Requirements 3.3, 3.4**
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { buildBadgeSnippets } from "@/lib/badge-snippets";

const seg = (s: string) =>
  encodeURIComponent(s).replace(
    /[!'()*]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0"),
  );

const siteArb = fc.constantFrom(
  "http://localhost:3000",
  "https://repo-graveyard.example",
  "https://example.com",
);
const nameArb = fc.oneof(
  fc.string({ minLength: 1, maxLength: 40 }),
  fc.string({ unit: "grapheme", minLength: 1, maxLength: 20 }),
  fc.constantFrom("a b", "x)y(z", "ü/ñ", "a'b*c!", "x".repeat(200)),
);
const styleArb = fc.constantFrom("haunted" as const, "flat" as const);

describe("Preservation: badge snippets are stable (3.3, 3.4)", () => {
  it("markdown, html and urls match the existing format for any input", () => {
    fc.assert(
      fc.property(
        siteArb,
        nameArb,
        nameArb,
        fc.boolean(),
        styleArb,
        (site, owner, repo, isRepo, style) => {
          const target = isRepo
            ? ({ kind: "repo", owner, repo } as const)
            : ({ kind: "owner", owner } as const);
          const segments = isRepo ? `${seg(owner)}/${seg(repo)}` : seg(owner);
          const query = style === "flat" ? "?style=flat" : "";
          const out = buildBadgeSnippets(site, target, style);

          const previewUrl = `/api/badge/${segments}${query}`;
          const imageUrl = `${site}${previewUrl}`;
          const linkUrl = `${site}/g/${segments}`;
          expect(out.previewUrl).toBe(previewUrl);
          expect(out.imageUrl).toBe(imageUrl);
          expect(out.linkUrl).toBe(linkUrl);
          expect(out.markdown).toBe(`[![Repo Graveyard](${imageUrl})](${linkUrl})`);
          expect(out.html.startsWith(`<a href="`)).toBe(true);
          expect(out.html.endsWith(`alt="Repo Graveyard"></a>`)).toBe(true);
          // Deterministic.
          expect(buildBadgeSnippets(site, target, style)).toEqual(out);
        },
      ),
      { numRuns: 150 },
    );
  });

  it("known example: haunted repo badge", () => {
    expect(
      buildBadgeSnippets("https://x.test", { kind: "repo", owner: "ann", repo: "a b" }, "haunted")
        .markdown,
    ).toBe(
      "[![Repo Graveyard](https://x.test/api/badge/ann/a%20b)](https://x.test/g/ann/a%20b)",
    );
  });
});
