/**
 * DOM test: Lights On (day) is a read-only viewer. The séance, Kiro export,
 * badge entry points and the full detail panel never render in day; night keeps
 * all of them. Clicking a sprite in day leaves selection intact but opens no
 * detail panel (16.3 will add the day info card).
 *
 * Requirements: 2.6, 7.1
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import SceneView from "@/components/scene/SceneView";
import { ThemeProvider } from "@/components/scene/ThemeProvider";
import { buildRows } from "@/lib/graveyard-view";
import type { RepoFacts } from "@/lib/lifecycle";

const NOW = "2024-06-01T00:00:00.000Z";
const DAY_MS = 86_400_000;

function makeRepo(name: string, daysQuiet: number): RepoFacts {
  return {
    name,
    description: null,
    url: `https://github.com/octocat/${name}`,
    pushedAt: new Date(Date.parse(NOW) - daysQuiet * DAY_MS).toISOString(),
    createdAt: new Date(Date.parse(NOW) - 600 * DAY_MS).toISOString(),
    isArchived: false,
    isFork: false,
    homepageUrl: null,
    stargazerCount: 0,
    primaryLanguage: null,
    openIssueCount: 0,
    releaseCount: 0,
    readmeBytes: null,
    lastCommitMessage: null,
    languageColor: null,
    forkCount: 0,
    topics: [],
  };
}

const REPOS: RepoFacts[] = [makeRepo("zombie-a", 120), makeRepo("zombie-b", 130)];

function renderScene() {
  return render(
    <ThemeProvider>
      <SceneView
        rows={buildRows(REPOS, {}, NOW)}
        repos={REPOS}
        truncated={false}
        username="octocat"
        renderedAt={NOW}
        mode="live"
        at="gate"
      />
    </ThemeProvider>,
  );
}

const lightsSwitch = () =>
  screen.getAllByRole("switch", { name: /lights on/i, hidden: true })[0];
const creature = () =>
  document.querySelector<HTMLElement>(
    '[data-testid="place-view"] button[aria-label*="zombie"]',
  )!;

/** Every read-only-violating control, probed by test id, role and label. */
function forbiddenControls(): string[] {
  const found: string[] = [];
  const byTestId = ["get-badge-button", "get-badge-menu-item"];
  for (const id of byTestId) {
    if (screen.queryByTestId(id)) found.push(id);
  }
  const byName: Array<[string, RegExp]> = [
    ["button", /hold (a|another) séance/i],
    ["button", /share (this repo|your graveyard)/i],
    ["button", /(raise|resume|revive) .*in kiro/i],
    ["button", /^(revive|seal|mark finished|undo)/i],
  ];
  for (const [role, name] of byName) {
    if (screen.queryAllByRole(role as "button", { name, hidden: true }).length) {
      found.push(`${role}:${name}`);
    }
  }
  if (document.querySelector('[data-slot="revive-in-kiro"]')) found.push("kiro-slot");
  if (document.querySelector('[data-testid="detail-overlay"]')) found.push("detail-panel");
  return found;
}

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("Day is a read-only viewer", () => {
  it("renders no séance, Kiro, badge, override or detail-panel controls in day", async () => {
    renderScene();
    fireEvent.click(lightsSwitch());
    expect(document.getElementById("scene-root")!.getAttribute("data-theme")).toBe("day");
    expect(forbiddenControls()).toEqual([]);

    // Clicking a sprite keeps selection but opens no detail panel.
    fireEvent.click(creature());
    await new Promise((r) => setTimeout(r, 20));
    expect(
      document
        .querySelector('[data-testid="place-view"] button[data-selected="true"]')
        ?.getAttribute("aria-label"),
    ).toContain("zombie");
    expect(forbiddenControls()).toEqual([]);
    // 16.3: the only dialog in day is the simple info card, never the detail panel.
    expect(screen.queryByTestId("detail-overlay")).toBeNull();
    expect(screen.queryAllByRole("dialog").length).toBe(1);
    expect(screen.queryByTestId("day-info-card")).not.toBeNull();
  });

  it("still renders the header badge entry and the séance panel at night", async () => {
    renderScene();
    expect(screen.queryByTestId("get-badge-button")).not.toBeNull();

    fireEvent.click(creature());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeNull());
    expect(screen.queryByTestId("detail-overlay")).not.toBeNull();
    expect(
      screen.queryAllByRole("button", { name: /hold a séance/i, hidden: true }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryAllByRole("button", { name: /share this repo/i, hidden: true }).length,
    ).toBeGreaterThan(0);
  });
});
