/**
 * The landing page is daytime unconditionally (daytime-lights-on, task 18.1).
 *
 * Requirements: 3.1, 5.6
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import Home from "@/app/page";

afterEach(() => cleanup());

describe("day landing", () => {
  it("draws /art/day/landing.webp as an object-cover backdrop", () => {
    render(<Home />);
    const img = screen
      .getByTestId("landing-backdrop")
      .querySelector("img") as HTMLImageElement;
    expect(decodeURIComponent(img.getAttribute("src") ?? "")).toContain(
      "/art/day/landing.webp",
    );
    expect(img.className).toContain("object-cover");
    expect(img.className).toContain("object-center");
  });

  it("shows the sun (day sun art) and no moon", () => {
    const { container } = render(<Home />);
    const sun = screen.getByTestId("gate-sun");
    expect(sun.querySelector("[data-sun-source]")).not.toBeNull();
    expect(decodeURIComponent(sun.querySelector("img")?.getAttribute("src") ?? "")).toContain(
      "/art/day/sun.webp",
    );
    expect(screen.queryByTestId("gate-moon")).toBeNull();
    expect(container.querySelector("[data-testid='moon'], [data-moon-disc]")).toBeNull();
    const srcs = Array.from(container.querySelectorAll("img")).map((i) =>
      decodeURIComponent(i.getAttribute("src") ?? ""),
    );
    expect(srcs.some((s) => s.includes("moon.webp"))).toBe(false);
  });

  it("renders no night effects (fog, candles, ravens, vignette, flicker, lantern)", () => {
    const { container } = render(<Home />);
    expect(container.querySelector("[data-testid^='shell-fog']")).toBeNull();
    expect(container.querySelector("[data-testid='shell-backdrop']")).toBeNull();
    // The focus-ring tokens "candle-400" and "day-candle-ring" are colours, not candle effects.
    const html = container.innerHTML.replaceAll("day-candle-ring", "").replaceAll("candle-400", "");
    for (const word of ["fog-wisps", "candle", "raven", "vignette", "flicker", "lantern"]) {
      expect(html.toLowerCase(), word).not.toContain(word);
    }
    const srcs = Array.from(container.querySelectorAll("img")).map((i) =>
      decodeURIComponent(i.getAttribute("src") ?? ""),
    );
    // Night backdrop art never loads on the landing.
    expect(srcs.some((s) => s.includes("place-gate.webp"))).toBe(false);
    expect(container.querySelector("[data-theme='night']")).toBeNull();
  });

  it("source: GateScene has no night components or night art literals", () => {
    const gate = readFileSync(join(process.cwd(), "components/landing/GateScene.tsx"), "utf8");
    for (const name of ["ShellFog", "ShellBackdrop", "components/scene/Moon", "LanternCursor"]) {
      expect(gate, name).not.toContain(name);
    }
    expect(gate).toContain("themeArt(");
  });
});
