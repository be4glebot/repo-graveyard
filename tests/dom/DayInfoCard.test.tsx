// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

import DayInfoCard from "@/components/detail/DayInfoCard";
import type { RepoRow } from "@/lib/repoRow";

afterEach(cleanup);

const baseRow: RepoRow = {
  name: "weather-app",
  description: "A tiny weather dashboard",
  url: "https://github.com/ann/weather-app",
  homepageUrl: null,
  primaryLanguage: { name: "TypeScript", color: null },
  stargazerCount: 12,
  forkCount: 0,
  openIssueCount: 0,
  topics: [],
  pushedAt: null,
  createdAt: "2020-01-01T00:00:00Z",
  isArchived: false,
  isFork: false,
};

function renderCard(row: Partial<RepoRow> = {}, daysQuiet = 245, onClose = () => {}) {
  return render(
    <DayInfoCard
      row={{ ...baseRow, ...row }}
      owner="ann"
      daysQuiet={daysQuiet}
      onClose={onClose}
    />,
  );
}

describe("DayInfoCard", () => {
  it("shows every field", () => {
    renderCard();
    expect(screen.getByRole("dialog", { name: "weather-app" })).toBeTruthy();
    expect(screen.getByText("A tiny weather dashboard")).toBeTruthy();
    expect(screen.getByText("TypeScript")).toBeTruthy();
    expect(screen.getByText("last tended 8 months ago")).toBeTruthy();
    expect(screen.getByText("12 stars")).toBeTruthy();
  });

  it("omits missing description and language gracefully", () => {
    renderCard({ description: null, primaryLanguage: null });
    expect(screen.queryByTestId("day-info-language")).toBeNull();
    expect(screen.getByRole("dialog").querySelectorAll("p").length).toBe(1); // hint only
    expect(screen.getByTestId("day-info-tended")).toBeTruthy();
  });

  it("links to GitHub safely", () => {
    renderCard();
    const link = screen.getByRole("link", { name: "Open on GitHub" });
    expect(link.getAttribute("href")).toBe("https://github.com/ann/weather-app");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("falls back to a built GitHub url when the row url is not https", () => {
    renderCard({ url: "javascript:alert(1)" });
    expect(screen.getByRole("link", { name: "Open on GitHub" }).getAttribute("href")).toBe(
      "https://github.com/ann/weather-app",
    );
  });

  it("shows the séance hint line", () => {
    renderCard();
    expect(screen.getByText("Turn the lights off to hold a séance.")).toBeTruthy();
  });

  it("closes with Escape and returns focus to the opener", () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>opener</button>
          {open && (
            <DayInfoCard
              row={baseRow}
              owner="ann"
              daysQuiet={10}
              onClose={() => setOpen(false)}
            />
          )}
        </>
      );
    }
    render(<Host />);
    const opener = screen.getByText("opener");
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("calls onClose from the Close button", () => {
    const onClose = vi.fn();
    renderCard({}, 5, onClose);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
