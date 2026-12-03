import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Validates: Requirements 8.2, 8.3, 8.4
describe("steering design.md lights-on text", () => {
  const text = readFileSync(
    join(process.cwd(), ".kiro", "steering", "design.md"),
    "utf8",
  ).toLowerCase();

  it("no longer describes a paper register", () => {
    expect(text).not.toContain("paper register");
  });

  it("no longer contains the sinister copy table", () => {
    expect(text).not.toContain("copy turns sinister");
  });

  it('mentions the "View as list" accessibility view', () => {
    expect(text).toContain("view as list");
  });

  // Validates: Requirements 8.1, 8.2, 8.3 (task 16.7)
  it("describes Lights On as a read-only viewer with one sprite per category", () => {
    expect(text).toContain("read-only viewer");
    expect(text).toContain("one painted sprite");
    expect(text).toContain("same at every decay stage");
    expect(text).toContain("daypalette");
    expect(text).toContain("turn the lights off to hold a séance.");
  });

  // Validates: Requirements 8.1 (task 17.8)
  it("documents day by default, the cutscenes and the day readability rule", () => {
    expect(text).toContain("opens in day by default");
    expect(text).toContain("session-only");
    expect(text).toContain("cutscene");
    expect(text).toContain("sunrise");
    expect(text).toContain("prefers-reduced-motion");
    expect(text).toContain("no thunder sound exists yet");
    expect(text).toContain("dark warm ink on solid or near-solid cream panels");
    expect(text).toContain("at least 0.9");
    expect(text).toContain("4.5:1");
    expect(text).toContain("3:1");
  });

  it("no longer describes day as a Hallowed Ground only pilot", () => {
    expect(text).not.toContain("painted day art for this pilot");
    expect(text).not.toContain("other worlds use their night art");
  });
});
