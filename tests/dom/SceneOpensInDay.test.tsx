/**
 * Task 17.4: scene routes (/g/[username], /estate) open in day; Lights Off is
 * opt-in; the landing page and anything outside a scene scope stays night; the
 * theme never touches storage.
 *
 * Requirements: 2.1, 2.2
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import SceneView from "@/components/scene/SceneView";
import { ThemeProvider, useTheme } from "@/components/scene/ThemeProvider";
import GraveyardLayout from "@/app/g/[username]/layout";
import EstateLayout from "@/app/estate/layout";
import { buildRows } from "@/lib/graveyard-view";
import type { RepoFacts } from "@/lib/lifecycle";

const NOW = "2024-06-01T00:00:00.000Z";
const DAY_MS = 86_400_000;

const REPO: RepoFacts = {
  name: "fresh-ghost",
  description: null,
  url: "https://github.com/octocat/fresh-ghost",
  pushedAt: new Date(Date.parse(NOW) - DAY_MS).toISOString(),
  createdAt: new Date(Date.parse(NOW) - 400 * DAY_MS).toISOString(),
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

function scene() {
  return (
    <SceneView
      rows={buildRows([REPO], {}, NOW)}
      repos={[REPO]}
      truncated={false}
      username="octocat"
      renderedAt={NOW}
      mode="live"
    />
  );
}

function Probe() {
  return <span data-testid="probe">{useTheme().theme}</span>;
}

const sceneRoot = () => document.getElementById("scene-root") as HTMLElement;
const lightsSwitch = () =>
  screen.getAllByRole("switch", { name: /lights on/i })[0] as HTMLButtonElement;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("scene opens in day", () => {
  it("/g/[username] layout opens the scene in day and Lights Off goes to night", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        {GraveyardLayout({ children: scene() })}
      </ThemeProvider>,
    );
    expect(sceneRoot().getAttribute("data-theme")).toBe("day");
    expect(lightsSwitch().getAttribute("aria-checked")).toBe("true");

    await user.click(lightsSwitch());
    expect(sceneRoot().getAttribute("data-theme")).toBe("night");
  });

  it("/estate layout opens the scene in day", () => {
    render(
      <ThemeProvider>
        {EstateLayout({ children: scene() })}
      </ThemeProvider>,
    );
    expect(sceneRoot().getAttribute("data-theme")).toBe("day");
  });

  it("a fresh mount opens in day again after Lights Off (session-only)", async () => {
    const user = userEvent.setup();
    const first = render(<ThemeProvider>{GraveyardLayout({ children: scene() })}</ThemeProvider>);
    await user.click(lightsSwitch());
    expect(sceneRoot().getAttribute("data-theme")).toBe("night");
    first.unmount();

    render(<ThemeProvider>{GraveyardLayout({ children: scene() })}</ThemeProvider>);
    expect(sceneRoot().getAttribute("data-theme")).toBe("day");
  });

  it("the landing/root provider and no provider both stay night", () => {
    render(
      <>
        <ThemeProvider>
          <Probe />
        </ThemeProvider>
        <Probe />
      </>,
    );
    const probes = screen.getAllByTestId("probe");
    expect(probes.map((p) => p.textContent)).toEqual(["night", "night"]);
  });

  it("never writes to localStorage or cookies while toggling", async () => {
    const user = userEvent.setup();
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const cookie = vi.spyOn(document, "cookie", "set");
    render(<ThemeProvider>{GraveyardLayout({ children: scene() })}</ThemeProvider>);
    await user.click(lightsSwitch());
    await user.click(lightsSwitch());
    expect(setItem).not.toHaveBeenCalled();
    expect(cookie).not.toHaveBeenCalled();
  });
});
