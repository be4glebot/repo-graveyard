/**
 * The séance reveal is strictly ordered: hush → voice → cause → exhibits →
 * candles react → verdict → actions. These tests pin the order and pacing of
 * lib/seance-ritual.ts, not exact milliseconds.
 */
import { describe, expect, it } from "vitest";
import {
  HUSH_MS,
  PHRASE_FADE_MS,
  REVEAL_BEATS,
  RITUAL_MIN_MS,
  allLitAtMs,
  quietSpan,
  revealTimeline,
  ritualLines,
  splitPhrases,
  voicePlan,
} from "@/lib/seance-ritual";

const VOICE =
  "Your last message was a plea for help, and I have limped on holding that merge open ever since. Both sides still insist they are right, and I am rotting between them. I am built to settle arguments and I cannot settle this one alone.";

describe("ritual floor", () => {
  it("lets every candle light before the answer may be revealed", () => {
    expect(RITUAL_MIN_MS).toBeGreaterThanOrEqual(allLitAtMs(7));
  });
});

describe("splitPhrases", () => {
  it("keeps every word, in order", () => {
    const phrases = splitPhrases(VOICE);
    expect(phrases.join("")).toBe(VOICE);
    expect(phrases.length).toBeGreaterThan(2);
  });

  it("splits at sentence ends and commas, keeping the mark with its phrase", () => {
    const phrases = splitPhrases("One two three, four five six. Seven eight nine!");
    expect(phrases).toEqual(["One two three, ", "four five six. ", "Seven eight nine!"]);
  });

  it("never leaves a one- or two-word fragment on its own", () => {
    const phrases = splitPhrases("Well, I suppose, it was over. Yes. The end came quietly, and then nothing.");
    for (const p of phrases.slice(0, -1)) expect(p.trim().split(/\s+/).length).toBeGreaterThan(2);
  });

  it("never drops a character, whatever the punctuation", () => {
    for (const v of [',".', "…and then; nothing", "a,b,c", "— so it goes —", "Wait!!! What?"]) {
      expect(splitPhrases(v).join("")).toBe(v.replace(/\s+/g, " ").trim());
    }
  });

  it("is empty for empty or non-string input", () => {
    expect(splitPhrases("")).toEqual([]);
    expect(splitPhrases("   ")).toEqual([]);
    expect(splitPhrases(undefined as unknown as string)).toEqual([]);
  });
});

describe("voicePlan", () => {
  it("starts phrases in order and pauses longer after a full stop", () => {
    const { phrases, durationMs } = voicePlan(VOICE);
    expect(phrases[0].atMs).toBe(0);
    for (let i = 1; i < phrases.length; i += 1) {
      expect(phrases[i].atMs).toBeGreaterThan(phrases[i - 1].atMs);
    }
    const last = phrases[phrases.length - 1];
    expect(durationMs).toBeGreaterThanOrEqual(last.atMs + PHRASE_FADE_MS);
    // A 45-word voice reads in roughly 2.5–4 s.
    expect(durationMs).toBeGreaterThan(2500);
    expect(durationMs).toBeLessThan(4200);
  });

  it("marks sentence-ending phrases", () => {
    const { phrases } = voicePlan("The first part goes here, the second part ends it. A third part stands alone.");
    expect(phrases.map((p) => p.endsSentence)).toEqual([false, true, true]);
  });
});

describe("revealTimeline", () => {
  it("runs the beats in strict order, voice long before the verdict", () => {
    for (const n of [0, 1, 2, 4]) {
      const tl = revealTimeline(VOICE, n);
      const times = REVEAL_BEATS.map((b) => tl[b]);
      for (let i = 1; i < times.length; i += 1) expect(times[i]).toBeGreaterThan(times[i - 1]);
      expect(tl.hush).toBe(0);
      expect(tl.voice).toBe(HUSH_MS);
      expect(tl.cause).toBeGreaterThanOrEqual(tl.voice + voicePlan(VOICE).durationMs);
      expect(tl.doneMs).toBeGreaterThan(tl.actions);
    }
  });

  it("gives more exhibits more time before the candles react", () => {
    expect(revealTimeline(VOICE, 4).react).toBeGreaterThan(revealTimeline(VOICE, 2).react);
  });

  it("collapses to one moment under reduced motion", () => {
    const tl = revealTimeline(VOICE, 3, true);
    for (const b of REVEAL_BEATS) expect(tl[b]).toBe(0);
    expect(tl.doneMs).toBe(0);
  });
});

describe("ritualLines", () => {
  const NOW = "2026-12-20T00:00:00Z";

  it("leads with real facts when they are known", () => {
    const lines = ritualLines(
      "barrow-sync",
      {
        lastCommitMessage: "begin three-way merge, send help\n\nlong body",
        openIssueCount: 7,
        pushedAt: "2024-07-04T00:00:00Z",
        primaryLanguage: "Go",
      },
      NOW,
    );
    expect(lines[0]).toBe("Its last words: “begin three-way merge, send help”");
    expect(lines).toContain("7 questions still waiting in the issues");
    expect(lines).toContain("It still dreams in Go");
    expect(lines.some((l) => l.startsWith("Silent for 2 years"))).toBe(true);
  });

  it("falls back to ritual lines, and always ends with them", () => {
    const lines = ritualLines("crypt-keeper");
    expect(lines).toEqual(["Calling crypt-keeper back…", "Reading its last words…", "Something is answering…"]);
    expect(ritualLines("x", { openIssueCount: 0 }).at(-1)).toBe("Something is answering…");
  });

  it("clips very long commit messages", () => {
    const [first] = ritualLines("r", { lastCommitMessage: "a".repeat(200) });
    expect(first.length).toBeLessThan(90);
    expect(first).toContain("…");
  });
});

describe("quietSpan", () => {
  it("formats days, months and years", () => {
    const now = "2026-12-20T00:00:00Z";
    expect(quietSpan("2026-12-19T00:00:00Z", now)).toBe("1 day");
    expect(quietSpan("2026-10-01T00:00:00Z", now)).toBe("2 months");
    expect(quietSpan("2024-12-20T00:00:00Z", now)).toBe("2 years");
  });

  it("is null when unknown, invalid or in the future", () => {
    expect(quietSpan(null, "2026-01-01")).toBeNull();
    expect(quietSpan("2026-01-01", undefined)).toBeNull();
    expect(quietSpan("nope", "2026-01-01")).toBeNull();
    expect(quietSpan("2027-01-01", "2026-01-01")).toBeNull();
  });
});
