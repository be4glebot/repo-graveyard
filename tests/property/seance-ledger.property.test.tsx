// @vitest-environment jsdom
/**
 * Exhibits (the ledger of unfinished business): a real ordered list, one item
 * per entry in order, each with its title, detail and a typed evidence chip.
 * Evidence links to GitHub only for real repos, never for the sample estate.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import * as fc from "fast-check";
import { Exhibits } from "@/components/seance/ResultParts";
import { classifyEvidence } from "@/lib/seance-display";

afterEach(cleanup);

const text = fc.string({ minLength: 1, maxLength: 40 }).filter((s) => s.trim().length > 0);
const evidence = fc.oneof(
  text,
  text.map((t) => `last commit: ${t}`),
  fc.integer({ min: 0, max: 99 }).map((n) => `open issues: ${n}`),
  fc.integer({ min: 0, max: 9 }).map((n) => `releases: ${n}`),
  text.map((t) => `readme: ${t}`),
);
const item = fc.record({ title: text, detail: text, evidence });

describe("seance-ledger property tests", () => {
  it("renders an ordered list with one item per entry, title then detail then evidence", () => {
    fc.assert(
      fc.property(fc.array(item, { minLength: 1, maxLength: 5 }), fc.boolean(), (items, shown) => {
        const { container, unmount } = render(
          <Exhibits items={items} owner="" repo="r" shown={shown} />,
        );
        const ol = container.querySelector("ol")!;
        expect(ol).not.toBeNull();
        expect(ol.hasAttribute("reversed")).toBe(false);
        expect(ol.hasAttribute("start")).toBe(false);
        const lis = Array.from(ol.children);
        expect(lis).toHaveLength(items.length);
        lis.forEach((li, i) => {
          expect(li.tagName).toBe("LI");
          const title = li.querySelector(".sr-ex-title")!;
          const detail = li.querySelector(".sr-ex-detail")!;
          const chip = li.querySelector(".sr-chip")!;
          expect(title.textContent).toBe(items[i].title);
          expect(detail.textContent).toBe(items[i].detail);
          const want = classifyEvidence(items[i].evidence);
          expect(chip.getAttribute("data-kind")).toBe(want.kind);
          expect(chip.querySelector(".sr-chip-value")!.textContent).toBe(want.value);
          expect(chip.querySelector(".sr-chip-kind")!.textContent).toBe(want.label);
          // Reading order: title, detail, evidence.
          expect(title.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
          expect(detail.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
          // Numbering is decorative; the list itself carries the order.
          expect(li.querySelector(".sr-ex-num")!.getAttribute("aria-hidden")).toBe("true");
        });
        expect(container.querySelector("section")!.getAttribute("data-on")).toBe(String(shown));
        unmount();
      }),
      { numRuns: 60 },
    );
  });

  it("renders nothing for an empty ledger", () => {
    const { container } = render(<Exhibits items={[]} owner="" repo="r" shown />);
    expect(container.innerHTML).toBe("");
  });

  it("links commit and issue evidence to GitHub for real repos only", () => {
    const items = [
      { title: "A", detail: "a", evidence: "last commit: begin merge" },
      { title: "B", detail: "b", evidence: "open issues: 7" },
      { title: "C", detail: "c", evidence: "releases: 4" },
    ];
    const live = render(<Exhibits items={items} owner="mossgrove" repo="barrow-sync" shown />);
    const links = Array.from(live.container.querySelectorAll("a"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://github.com/mossgrove/barrow-sync/commits",
      "https://github.com/mossgrove/barrow-sync/issues",
    ]);
    for (const a of links) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toContain("noopener");
    }
    live.unmount();

    const estate = render(<Exhibits items={items} owner="" repo="barrow-sync" shown />);
    expect(estate.container.querySelector("a")).toBeNull();
  });

  it("uses the heading it is given", () => {
    const { container } = render(
      <Exhibits items={[{ title: "A", detail: "a", evidence: "releases: 1" }]} owner="" repo="r" shown heading="What it leaves behind" />,
    );
    expect(container.querySelector("h3")!.textContent).toBe("What it leaves behind");
    expect(container.querySelector("section")!.getAttribute("aria-label")).toBe("What it leaves behind");
  });
});
