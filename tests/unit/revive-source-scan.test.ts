import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Source scan for "Revive with Claude Code": no colour literals or raw HTML in
 * the revive files, no trace of the old Kiro branding anywhere in the séance,
 * the dialog builds its prompt with buildClaudePrompt, and the brief module
 * stays pure.
 */
const FILES = [
  "components/seance/ReviveButton.tsx",
  "components/seance/ReviveDialog.tsx",
  "components/seance/ReviveSlot.tsx",
  "lib/revive-brief.ts",
];

function raw(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function load(path: string): string {
  // Strip block and line comments (line comments not preceded by ':' to keep URLs).
  return raw(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

const SEANCE_DIR = "components/seance";
const SEANCE_FILES = readdirSync(join(process.cwd(), SEANCE_DIR))
  .filter((f) => /\.(tsx?|css)$/.test(f))
  .map((f) => `${SEANCE_DIR}/${f}`);

describe("revive source scan", () => {
  for (const file of FILES) {
    describe(file, () => {
      const src = load(file);
      it("has no hex colour literals", () => {
        expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      });
      it("has no rgb/rgba/hsl/hsla colour functions", () => {
        expect(src).not.toMatch(/\b(rgba?|hsla?)\(/i);
      });
      it("never uses dangerouslySetInnerHTML", () => {
        expect(src).not.toContain("dangerouslySetInnerHTML");
      });
    });
  }

  it("the old Kiro files are gone", () => {
    expect(SEANCE_FILES).not.toContain("components/seance/ReviveInKiro.tsx");
    expect(SEANCE_FILES).not.toContain("components/seance/KiroSlot.tsx");
  });

  it.each([...SEANCE_FILES, "lib/revive-brief.ts", "app/styles/seance.css"])(
    "%s never mentions Kiro (code or comments)",
    (file) => {
      expect(raw(file)).not.toMatch(/kiro/i);
    },
  );

  it("the dialog copies a prompt built by buildClaudePrompt", () => {
    const dialog = load("components/seance/ReviveDialog.tsx");
    expect(dialog).toMatch(/import\s*\{[^}]*\bbuildClaudePrompt\b[^}]*\}\s*from\s*["']@\/lib\/revive-brief["']/);
    expect(dialog).toMatch(/buildClaudePrompt\(result, facts\)/);
    expect(dialog).toContain("Copy Claude Code prompt");
  });

  it("the button opens that dialog and is labelled for Claude Code", () => {
    const button = load("components/seance/ReviveButton.tsx");
    expect(button).toMatch(/import\s*\{\s*ReviveDialog\s*\}\s*from\s*["']\.\/ReviveDialog["']/);
    expect(button).toContain("Revive with Claude Code");
    expect(load("components/seance/ReviveSlot.tsx")).toMatch(/from\s*["']\.\/ReviveButton["']/);
  });

  describe("lib/revive-brief.ts purity", () => {
    const src = load("lib/revive-brief.ts");
    it("does not touch Date, Math.random, fetch or localStorage", () => {
      expect(src).not.toMatch(/\bDate\b/);
      expect(src).not.toMatch(/Math\.random/);
      expect(src).not.toMatch(/\bfetch\b/);
      expect(src).not.toMatch(/localStorage/);
    });
  });
});
