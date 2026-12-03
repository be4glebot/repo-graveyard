/**
 * Day shows the painted plates at true colours: nothing drawn over the art
 * (above the creature layer or between the plate and the creatures) is a
 * light wash, and day sprites render at opacity 1 with no filter. Night keeps
 * its seam haze and ghost rim glow.
 *
 * Requirements: 3.1, 5.6
 */
import { useEffect, type ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";

import Creature from "@/components/creatures/Creature";
import { ThemeProvider, useTheme } from "@/components/scene/ThemeProvider";
import GroundArt from "@/components/world/GroundArt";
import SkyArt from "@/components/world/SkyArt";
import WorldCreatures from "@/components/world/WorldCreatures";
import WorldStage from "@/components/world/WorldStage";
import type { GraveyardRow } from "@/lib/graveyard-view";
import type { LifecycleState } from "@/lib/lifecycle";
import type { Theme } from "@/lib/theme-art";
import { computeWorldLayout, type WorldPlace } from "@/lib/world-layout";

afterEach(() => cleanup());

const W = 1280;
const H = 800;

function SetTheme({ theme, children }: { theme: Theme; children: ReactNode }) {
  const { setTheme } = useTheme();
  useEffect(() => setTheme(theme), [setTheme, theme]);
  return <>{children}</>;
}

const withTheme = (theme: Theme, node: ReactNode) => (
  <ThemeProvider>
    <SetTheme theme={theme}>{node}</SetTheme>
  </ThemeProvider>
);

const names = (n: number) => Array.from({ length: n }, (_, i) => `repo-${i}`);

function row(i: number, state: LifecycleState, decayLevel: number | null): GraveyardRow {
  return {
    name: `repo-${i}`,
    url: `https://github.com/octocat/repo-${i}`,
    state,
    daysQuiet: 100 + i,
    decayLevel,
  };
}

/** Inline styles that paint a cream/night-sky wash over the art. */
const WASH = /night-cover|night-sky|day-wash|day-haze|day-light|--color-fog/;

function washes(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>("*")).filter((el) => {
    // The solid fallback fill sits at z 0 behind the plates, not over them.
    if (el.getAttribute("data-testid") === "world-bg") return false;
    // Path flagstones are small radial seams, not a full-width layer.
    if (el.getAttribute("data-testid") === "ground-path") return false;
    const bg = `${el.style.backgroundImage} ${el.style.background} ${el.style.backgroundColor}`;
    return WASH.test(bg);
  });
}

describe("day: no veil over the painted plates", () => {
  for (const place of ["sky", "ground"] as const satisfies WorldPlace[]) {
    it(`${place} art draws no seam haze or cream wash in day`, () => {
      const layout = computeWorldLayout({
        place,
        names: names(60),
        viewportW: W,
        viewportH: H,
      });
      expect(layout.blendZones.length).toBeGreaterThan(0);
      const Art = place === "sky" ? SkyArt : GroundArt;
      const { container } = render(
        withTheme("day", <Art layout={layout} rows={[]} viewportW={W} theme="day" />),
      );
      expect(container.querySelectorAll("[data-blend-zone]")).toHaveLength(0);
      expect(washes(container).map((e) => e.outerHTML.slice(0, 200))).toEqual([]);
      // No element carries a reduced opacity that is not a star/mist/glow
      // effect; day plates (img / crop layers) are at full opacity.
      for (const img of Array.from(container.querySelectorAll<HTMLElement>("img"))) {
        let el: HTMLElement | null = img;
        while (el && el !== container) {
          expect(el.style.opacity === "" || el.style.opacity === "1").toBe(true);
          expect(el.style.filter === "" || el.style.filter === "none").toBe(true);
          el = el.parentElement;
        }
      }
    });

    it(`${place} art keeps its seam haze in night`, () => {
      const layout = computeWorldLayout({
        place,
        names: names(60),
        viewportW: W,
        viewportH: H,
      });
      const Art = place === "sky" ? SkyArt : GroundArt;
      const { container } = render(
        withTheme("night", <Art layout={layout} rows={[]} viewportW={W} theme="night" />),
      );
      expect(container.querySelectorAll("[data-blend-zone]")).toHaveLength(
        layout.blendZones.length,
      );
    });
  }
});

describe("day: creatures render as painted", () => {
  function renderWorld(theme: Theme) {
    const rows = [
      row(0, "ghost", 0),
      row(1, "ghost", 3),
      row(2, "zombie", 4),
      row(3, "risen", null),
    ];
    const layout = computeWorldLayout({
      place: "sky",
      names: rows.map((r) => r.name),
      viewportW: W,
      viewportH: H,
    });
    const utils = render(
      withTheme(
        theme,
        <WorldStage heightPx={layout.heightPx}>
          <WorldCreatures
            layout={layout}
            rows={rows}
            viewportW={W}
            selectedName={null}
            onSelect={() => {}}
            theme={theme}
          />
        </WorldStage>,
      ),
    );
    return utils;
  }

  it("day creature wrappers carry no filter (no depth dim, no ghost rim glow)", () => {
    const { getAllByTestId } = renderWorld("day");
    for (const li of getAllByTestId("scatter-creature")) {
      expect(li.style.filter).toBe("");
    }
  });

  it("night ghosts keep their rim glow filter", () => {
    const { getAllByTestId } = renderWorld("night");
    const ghosts = getAllByTestId("scatter-creature").filter((li) =>
      ["repo-0", "repo-1"].includes(li.getAttribute("data-name") ?? ""),
    );
    expect(ghosts.length).toBeGreaterThan(0);
    for (const li of ghosts) expect(li.style.filter).not.toBe("");
  });

  it.each([
    ["ghost", 3],
    ["zombie", 4],
    ["risen", null],
    ["coffin", null],
  ] as const)("day %s sprite has opacity 1 and no filter on itself or its wrapper", (state, decay) => {
    const { container } = render(
      withTheme("day", <Creature row={row(0, state, decay)} animationClassName="decay" />),
    );
    const sprite = container.querySelector<HTMLElement>('[data-day-sprite="true"]');
    expect(sprite).not.toBeNull();
    expect(sprite!.style.opacity).toBe("1");
    expect(sprite!.style.filter).toBe("");
    const img = sprite!.querySelector("img")!;
    expect(img.style.opacity === "" || img.style.opacity === "1").toBe(true);
    expect(img.style.filter).toBe("");
  });
});
