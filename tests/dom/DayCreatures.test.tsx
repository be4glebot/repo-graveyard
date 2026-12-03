/**
 * Day creatures use one sprite per category; night is unchanged.
 * Requirements: 3.1, 3.4, 3.6
 */
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";

import Creature from "@/components/creatures/Creature";
import { ThemeProvider, useTheme } from "@/components/scene/ThemeProvider";
import type { GraveyardRow } from "@/lib/graveyard-view";
import type { LifecycleState } from "@/lib/lifecycle";
import type { Theme } from "@/lib/theme-art";

afterEach(() => cleanup());

function SetTheme({ theme }: { theme: Theme }) {
  const { setTheme } = useTheme();
  useEffect(() => setTheme(theme), [theme, setTheme]);
  return null;
}

function row(state: LifecycleState, decayLevel: number | null): GraveyardRow {
  return {
    name: "repo",
    url: "https://github.com/octocat/repo",
    state,
    daysQuiet: 100,
    decayLevel,
  };
}

function renderCreature(theme: Theme, r: GraveyardRow, className = "decay-class") {
  const utils = render(
    <ThemeProvider>
      <SetTheme theme={theme} />
      <Creature row={r} animationClassName={className}>
        <span data-testid="decay-layer" />
      </Creature>
    </ThemeProvider>,
  );
  const img = utils.container.querySelector("img") as HTMLImageElement;
  const src = decodeURIComponent(img.getAttribute("src") ?? "");
  const wrapper = img.parentElement as HTMLElement;
  return { ...utils, img, src, wrapper };
}

describe("day sprites per state", () => {
  const cases: Array<[LifecycleState, number | null, string]> = [
    ["ghost", 2, "/art/day/spirit.webp"],
    ["zombie", 4, "/art/day/statue.webp"],
    ["risen", null, "/art/day/waking.webp"],
    ["coffin", null, "/art/day/keepsake.webp"],
  ];
  for (const [state, decay, file] of cases) {
    it(`${state} renders ${file} in day`, () => {
      const { src } = renderCreature("day", row(state, decay));
      expect(src).toContain(file);
    });
  }

  it("tombstone keeps the day tombstone art", () => {
    const { src } = renderCreature("day", row("tombstone", 0));
    expect(src).toContain("/art/day/tomb-arch-fresh.webp");
  });
});

describe("day sprites ignore decay", () => {
  for (const [state, levels] of [
    ["ghost", [0, 1, 2, 3]],
    ["zombie", [0, 1, 2, 3, 4]],
  ] as const) {
    it(`${state}: same src, size and opacity across decay stages`, () => {
      const seen = levels.map((level) => {
        const { img, src, wrapper, unmount } = renderCreature(
          "day",
          row(state, level),
          `${state}-decay-${level}`,
        );
        const out = {
          src,
          width: img.getAttribute("width"),
          height: img.getAttribute("height"),
          opacity: wrapper.style.opacity,
          cls: wrapper.className,
          layers: document.querySelectorAll("[data-testid='decay-layer']").length,
        };
        unmount();
        return out;
      });
      for (const s of seen) expect(s).toEqual(seen[0]);
      expect(seen[0].opacity).toBe("1");
      expect(seen[0].cls).toBe("");
      expect(seen[0].layers).toBe(0);
    });
  }

  it("falls back to the night art when the day file is missing", () => {
    const { img, container } = renderCreature("day", row("ghost", 1));
    fireEvent.error(img);
    const next = container.querySelector("img") as HTMLImageElement;
    const src = decodeURIComponent(next.getAttribute("src") ?? "");
    expect(src).toContain("/art/ghost-1.webp");
    expect(src).not.toContain("/art/day/");
  });
});

describe("night is unchanged", () => {
  it("uses decay art, decay class and children", () => {
    const { src, wrapper } = renderCreature("night", row("ghost", 2), "ghost-decay-2");
    expect(src).toContain("/art/ghost-2.webp");
    expect(src).not.toContain("/art/day/");
    expect(wrapper.className).toBe("ghost-decay-2");
    expect(wrapper.style.opacity).toBe("");
    expect(document.querySelectorAll("[data-testid='decay-layer']").length).toBe(1);
  });

  it("zombie night art keeps its decay stage", () => {
    const { src } = renderCreature("night", row("zombie", 3));
    expect(src).toContain("/art/zombie-3.webp");
  });
});
