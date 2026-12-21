// @vitest-environment jsdom
/**
 * Séance result parts render model text as literal text: hostile markup,
 * markdown and links never become elements. Each verdict prints its word.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import * as fc from "fast-check";
import { CauseLine, Exhibits, SpiritVoice, VerdictBand } from "@/components/seance/ResultParts";
import { classifyEvidence } from "@/lib/seance-display";
import { voicePlan } from "@/lib/seance-ritual";
import { VERDICT_COPY } from "@/lib/seance-transcript";
import { VERDICTS, splitSentences } from "@/lib/seance-schema";

afterEach(cleanup);

const HOSTILE = [
  "<b>bold</b>",
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "<a href=\"https://evil.example\">click</a>",
  "[click me](https://evil.example)",
  "![pic](https://evil.example/x.png)",
  "https://evil.example/path?q=1&r=2",
  "&lt;i&gt; &amp; &#60;u&#62;",
  "**strong** _em_ `code`",
  "<iframe src=x></iframe>",
];

const fragment = fc.oneof(fc.constantFrom(...HOSTILE), fc.string({ minLength: 1, maxLength: 12 }));
const text = fc
  .array(fragment, { minLength: 1, maxLength: 4 })
  .map((parts) => parts.join(" ").replace(/\s+/g, " ").trim())
  .filter((s) => s.length > 0);
const voice = fc
  .array(text, { minLength: 1, maxLength: 3 })
  .map((parts) => parts.map((p) => p.replace(/[.!?]+/g, "") + ".").join(" "))
  .filter((s) => splitSentences(s).length > 0);
const item = fc.record({ title: text, detail: text, evidence: text });

// Only the components' own markup may appear (no links: estate owner).
const OWN_TAGS = new Set(["DIV", "P", "SPAN", "OL", "LI", "SECTION", "H3", "SVG", "PATH", "CIRCLE", "RECT"]);

function assertNoInjectedElements(root: HTMLElement) {
  for (const el of Array.from(root.querySelectorAll("*"))) {
    expect(OWN_TAGS.has(el.tagName.toUpperCase())).toBe(true);
  }
  expect(root.querySelector("script,a,img,b,i,iframe,strong,em,code")).toBeNull();
}

describe("seance-render property tests", () => {
  it("renders every result field as literal text", () => {
    fc.assert(
      fc.property(
        voice,
        text,
        fc.array(item, { minLength: 1, maxLength: 4 }),
        fc.constantFrom(...VERDICTS),
        text,
        (v, cause, items, verdict, reason) => {
          const { container, unmount } = render(
            <div>
              <SpiritVoice phrases={voicePlan(v).phrases} shown cold={false} />
              <CauseLine heading="Cause of death" text={cause} shown />
              <Exhibits items={items} owner="" repo="r" shown />
              <VerdictBand result={{ voice: v, causeOfDeath: cause, unfinishedBusiness: items, verdict, verdictReason: reason }} shown reasonShown />
            </div>,
          );
          const root = container.firstElementChild as HTMLElement;
          assertNoInjectedElements(root);
          expect(root.querySelector("[data-seance-voice]")!.textContent).toBe(v.replace(/\s+/g, " ").trim());
          expect(root.querySelector(".sr-cause-text")!.textContent).toBe(cause);
          items.forEach((it, i) => {
            const li = root.querySelectorAll(".sr-ex")[i];
            expect(li.querySelector(".sr-ex-title")!.textContent).toBe(it.title);
            expect(li.querySelector(".sr-chip-value")!.textContent).toBe(classifyEvidence(it.evidence).value);
          });
          expect(root.querySelector(".sr-verdict-reason")!.textContent).toBe(reason);
          unmount();
        },
      ),
      { numRuns: 60 },
    );
  });

  it("prints each verdict in words, never colour alone", () => {
    for (const verdict of VERDICTS) {
      const { container, unmount } = render(
        <VerdictBand
          result={{ voice: "x.", causeOfDeath: "y.", unfinishedBusiness: [], verdict, verdictReason: "Because." }}
          shown
          reasonShown
        />,
      );
      const band = container.querySelector(".sr-verdict")!;
      expect(band.getAttribute("data-verdict")).toBe(verdict);
      expect(band.getAttribute("data-tone")).toBe(VERDICT_COPY[verdict].tone);
      expect(container.querySelector(".sr-verdict-word")!.textContent).toBe(VERDICT_COPY[verdict].display);
      // The glyph is decorative.
      expect(container.querySelector(".sr-verdict-word svg")!.getAttribute("aria-hidden")).toBe("true");
      unmount();
    }
  });

  it("hides the voice phrases until shown, then reveals them with staggered delays", () => {
    const plan = voicePlan("One phrase is here, another follows on. Then a sentence ends it all.");
    const { container, rerender } = render(<SpiritVoice phrases={plan.phrases} shown={false} cold />);
    const p = container.querySelector("[data-seance-voice]")!;
    expect(p.getAttribute("data-on")).toBe("false");
    expect(p.getAttribute("data-tone")).toBe("cold");
    const spans = Array.from(p.querySelectorAll<HTMLElement>(".sr-phrase"));
    expect(spans.map((s) => s.style.getPropertyValue("--at"))).toEqual(plan.phrases.map((ph) => `${ph.atMs}ms`));
    rerender(<SpiritVoice phrases={plan.phrases} shown cold />);
    expect(p.getAttribute("data-on")).toBe("true");
  });
});
