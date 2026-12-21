// @vitest-environment jsdom
/**
 * Revive dialog: one primary action copies the Claude Code prompt built by
 * buildClaudePrompt; the clone command is offered only for real repos.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ReviveDialog, COPIED_PROMPT_MESSAGE, COPIED_CLONE_MESSAGE } from "@/components/seance/ReviveDialog";
import { buildClaudePrompt, buildCloneCommand, ESTATE_DEMO_NOTICE } from "@/lib/revive-brief";
import { BARROW, stubClipboard, stubMatchMedia } from "../helpers/seance-dom";

let writeText: ReturnType<typeof vi.fn>;
beforeEach(() => {
  stubMatchMedia();
  writeText = stubClipboard();
});
afterEach(cleanup);

const LIVE = { owner: "mossgrove", repo: "barrow-sync", state: "zombie" };
const ESTATE = { owner: "", repo: "barrow-sync", state: "zombie" };

describe("ReviveDialog", () => {
  it("is a labelled modal whose primary action has focus", () => {
    render(<ReviveDialog result={BARROW} facts={LIVE} onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByRole("heading").textContent).toContain("barrow-sync");
    expect(document.activeElement?.textContent).toBe("Copy Claude Code prompt");
    expect(document.body.textContent).not.toMatch(/kiro/i);
  });

  it("copies exactly the buildClaudePrompt output and announces it", async () => {
    const onAnnounce = vi.fn();
    render(<ReviveDialog result={BARROW} facts={LIVE} onClose={vi.fn()} onAnnounce={onAnnounce} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy Claude Code prompt" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText).toHaveBeenCalledWith(buildClaudePrompt(BARROW, LIVE));
    await waitFor(() => expect(onAnnounce).toHaveBeenCalledWith(COPIED_PROMPT_MESSAGE));
  });

  it("offers the clone command for a real repo", async () => {
    render(<ReviveDialog result={BARROW} facts={LIVE} onClose={vi.fn()} />);
    expect(document.body.textContent).toContain(buildCloneCommand(LIVE));
    fireEvent.click(screen.getByRole("button", { name: "Copy clone command" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(buildCloneCommand(LIVE)));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(COPIED_CLONE_MESSAGE));
    expect(screen.queryByTestId("estate-demo-note")).toBeNull();
  });

  it("hides the clone command for the sample estate and explains why", () => {
    render(<ReviveDialog result={BARROW} facts={ESTATE} onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Copy clone command" })).toBeNull();
    expect(document.body.textContent).not.toContain("git clone");
    expect(screen.getByTestId("estate-demo-note").textContent).toBe(ESTATE_DEMO_NOTICE);
    // The prompt and the brief still work.
    expect(screen.getByRole("button", { name: "Copy Claude Code prompt" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Download REVIVAL\.md/ })).toBeTruthy();
  });

  it("falls back to selectable text when the clipboard refuses", async () => {
    writeText.mockRejectedValueOnce(new Error("denied"));
    render(<ReviveDialog result={BARROW} facts={LIVE} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy Claude Code prompt" }));
    const area = await screen.findByLabelText("Claude Code prompt");
    expect((area as HTMLTextAreaElement).value).toBe(buildClaudePrompt(BARROW, LIVE));
  });

  it("closes on Escape, the close button and the scrim", () => {
    const onClose = vi.fn();
    render(<ReviveDialog result={BARROW} facts={LIVE} onClose={onClose} />);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByTestId("revive-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
