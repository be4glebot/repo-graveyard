// @vitest-environment jsdom
/**
 * The séance chamber's reveal, rendered with fixture outcomes.
 *
 * - The voice is revealed before anything else; the verdict lands last.
 * - Exhibits render every evidence chip.
 * - No ritual layer (smoke line) is present once the result shows.
 * - Escape settles a running reveal, closes a settled chamber, and focus
 *   goes back to the control that opened it.
 * - Reduced motion shows the whole result at once and settles.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { createRef } from "react";
import * as fc from "fast-check";
import SeanceChamber, { type SeanceChamberProps } from "@/components/seance/SeanceChamber";
import { classifyEvidence } from "@/lib/seance-display";
import { revealTimeline } from "@/lib/seance-ritual";
import { VERDICT_COPY } from "@/lib/seance-transcript";
import { VERDICTS, type SeanceResult } from "@/lib/seance-schema";
import { BARROW, stateFor, stubMatchMedia } from "../helpers/seance-dom";
import { validSeanceResult } from "./seance-arbitraries";

beforeEach(() => stubMatchMedia());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function props(over: Partial<SeanceChamberProps> = {}): SeanceChamberProps {
  return {
    state: stateFor("revealing"),
    owner: "",
    repo: "barrow-sync",
    creature: "zombie",
    decayLevel: 3,
    reduced: false,
    lines: ["Calling barrow-sync back…"],
    instant: false,
    onClose: vi.fn(),
    onSkip: vi.fn(),
    onSettle: vi.fn(),
    onRetry: vi.fn(),
    ...over,
  };
}

const q = <T extends Element = HTMLElement>(sel: string) => document.body.querySelector<T>(sel);
const on = (sel: string) => q(sel)?.getAttribute("data-on");

describe("séance chamber reveal", () => {
  it("speaks before it judges: voice → cause → exhibits → verdict → actions", () => {
    vi.useFakeTimers();
    const p = props();
    render(<SeanceChamber {...p} />);
    const tl = revealTimeline(BARROW.voice, BARROW.unfinishedBusiness.length);

    const voice = q("[data-seance-voice]")!;
    const verdict = q(".sr-verdict")!;
    expect(voice).not.toBeNull();
    expect(verdict).not.toBeNull();
    // DOM order: voice is read before the verdict.
    expect(voice.compareDocumentPosition(verdict) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The whole voice text is in the DOM from the start (selectable, readable).
    expect(voice.textContent).toBe(BARROW.voice);

    expect(on("[data-seance-voice]")).toBe("false");
    expect(on(".sr-verdict")).toBe("false");

    act(() => vi.advanceTimersByTime(tl.voice));
    expect(on("[data-seance-voice]")).toBe("true");
    expect(on(".sr-cause")).toBe("false");
    expect(on(".sr-verdict")).toBe("false");

    act(() => vi.advanceTimersByTime(tl.cause - tl.voice));
    expect(on(".sr-cause")).toBe("true");
    expect(on(".sr-exhibits")).toBe("false");

    act(() => vi.advanceTimersByTime(tl.exhibits - tl.cause));
    expect(on(".sr-exhibits")).toBe("true");
    expect(on(".sr-verdict")).toBe("false");

    act(() => vi.advanceTimersByTime(tl.react - tl.exhibits));
    // Candles react before the word lands.
    expect(q(".sc-stage")!.getAttribute("data-react")).toBe("flare");
    expect(on(".sr-verdict")).toBe("false");

    act(() => vi.advanceTimersByTime(tl.verdict - tl.react));
    expect(on(".sr-verdict")).toBe("true");
    expect(on(".sc-actions")).toBe("false");

    act(() => vi.advanceTimersByTime(tl.actions - tl.verdict));
    expect(on(".sc-actions")).toBe("true");
    expect(p.onSettle).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(tl.doneMs - tl.actions));
    expect(p.onSettle).toHaveBeenCalledTimes(1);
  });

  it("shows the verdict word and candle reaction for every verdict", () => {
    for (const verdict of VERDICTS) {
      const result: SeanceResult = { ...BARROW, verdict };
      render(<SeanceChamber {...props({ state: stateFor("settled", result), instant: true })} />);
      expect(q(".sr-verdict-word")!.textContent).toBe(VERDICT_COPY[verdict].display);
      expect(on(".sr-verdict")).toBe("true");
      expect(q(".sc-stage")!.getAttribute("data-react")).toBe(VERDICT_COPY[verdict].candles);
      // Only a revive offers Claude Code.
      const revive = Array.from(document.body.querySelectorAll("button")).some(
        (b) => b.textContent === "Revive with Claude Code",
      );
      expect(revive).toBe(verdict === "revive");
      cleanup();
    }
  });

  it("renders every exhibit's evidence and leaves no ritual layer over the result", () => {
    fc.assert(
      fc.property(validSeanceResult, (result) => {
        render(<SeanceChamber {...props({ state: stateFor("settled", result), instant: true })} />);
        const items = document.body.querySelectorAll(".sr-ex");
        expect(items).toHaveLength(result.unfinishedBusiness.length);
        result.unfinishedBusiness.forEach((item, i) => {
          const chip = items[i].querySelector(".sr-chip-value");
          expect(chip?.textContent).toBe(classifyEvidence(item.evidence).value);
          expect(items[i].querySelector(".sr-ex-title")?.textContent).toBe(item.title);
        });
        expect(q(".sc-smoke-line")).toBeNull();
        expect(q("[data-seance-ritual]")).toBeNull();
        cleanup();
      }),
      { numRuns: 25 },
    );
  });

  it("shows smoke lines only while the spirit gathers", () => {
    vi.useFakeTimers();
    render(<SeanceChamber {...props({ state: stateFor("ritual", null) })} />);
    expect(q(".sc-smoke-line")).not.toBeNull();
    expect(q("[data-seance-voice]")).toBeNull();
    expect(q(".sr-verdict")).toBeNull();
    act(() => vi.advanceTimersByTime(1500));
    expect(q(".sc-smoke-text")?.textContent).toBe("Calling barrow-sync back…");
  });

  it("reduced motion shows the full result at once and settles", () => {
    const p = props({ reduced: true });
    render(<SeanceChamber {...p} />);
    expect(on("[data-seance-voice]")).toBe("true");
    expect(on(".sr-cause")).toBe("true");
    expect(on(".sr-exhibits")).toBe("true");
    expect(on(".sr-verdict")).toBe("true");
    expect(on(".sc-actions")).toBe("true");
    expect(q(".sc-stage")!.getAttribute("data-jump")).toBe("true");
    expect(p.onSettle).toHaveBeenCalledTimes(1);
  });
});

describe("séance chamber keyboard and focus", () => {
  it("is a modal dialog that Escape settles mid-reveal and closes once settled", () => {
    const p = props();
    const { rerender } = render(<SeanceChamber {...p} />);
    const dialog = q('[role="dialog"][aria-modal="true"]');
    expect(dialog?.getAttribute("aria-labelledby")).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(p.onSettle).toHaveBeenCalledTimes(1);
    expect(p.onClose).not.toHaveBeenCalled();

    rerender(<SeanceChamber {...p} state={stateFor("settled")} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(p.onClose).toHaveBeenCalledTimes(1);
  });

  it("makes the panel inert while open and returns focus to the trigger on close", async () => {
    const triggerRef = createRef<HTMLButtonElement>();
    function Harness({ open }: { open: boolean }) {
      return (
        <div role="dialog" aria-label="Detail panel" data-testid="panel">
          <button ref={triggerRef} type="button">
            Hold a séance
          </button>
          {open ? <SeanceChamber {...props({ state: stateFor("settled"), instant: true, triggerRef })} /> : null}
        </div>
      );
    }
    const { rerender, getByTestId } = render(<Harness open={false} />);
    triggerRef.current!.focus();
    rerender(<Harness open />);
    expect(getByTestId("panel").hasAttribute("inert")).toBe(true);
    const chamber = q('[data-seance-chamber]')!;
    expect(chamber.contains(document.activeElement)).toBe(true);

    // Tab stays inside the chamber.
    for (let i = 0; i < 6; i += 1) {
      fireEvent.keyDown(window, { key: "Tab" });
      expect(chamber.contains(document.activeElement)).toBe(true);
    }

    rerender(<Harness open={false} />);
    expect(getByTestId("panel").hasAttribute("inert")).toBe(false);
    await waitFor(() => expect(document.activeElement).toBe(triggerRef.current));
  });
});
