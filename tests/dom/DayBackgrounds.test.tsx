/**
 * DOM tests: in day, Backdrop, SkyArt, CryptArt, PlaceBackground and the
 * EmptyScene sky/crypt variants resolve their plates through `themeArt`
 * (`/art/day/...`), keep the DayPalette underneath, and fall back to the
 * palette when the day file fails to load. Night keeps its night plates.
 *
 * Requirements: 3.1, 3.2, 3.4, 3.5, 3.6
 */
import { useEffect, type ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";

import Backdrop from "@/components/scene/Backdrop";
import PlaceBackground from "@/components/scene/PlaceBackground";
import { ThemeProvider, useTheme } from "@/components/scene/ThemeProvider";
import CryptArt from "@/components/world/CryptArt";
import EmptyScene from "@/components/world/EmptyScene";
import SkyArt from "@/components/world/SkyArt";
import { computeWorldLayout } from "@/lib/world-layout";
import { themeArt, type Theme } from "@/lib/theme-art";

afterEach(() => cleanup());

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

const q = (sel: string) => document.querySelectorAll(sel);
const decodedSrcs = (root: ParentNode = document) =>
  Array.from(root.querySelectorAll("img")).map((i) => decodeURIComponent(i.getAttribute("src") ?? ""));

const names = (n: number) => Array.from({ length: n }, (_, i) => `repo-${i}`);

describe("themeArt mapping for the new plates", () => {
  it.each([
    ["/art/bg-far.webp", "/art/day/bg-far.webp"],
    ["/art/place-sky.webp", "/art/day/place-sky.webp"],
    ["/art/place-gate.webp", "/art/day/place-gate.webp"],
    ["/art/place-crypt.webp", "/art/day/place-crypt.webp"],
  ])("%s -> %s in day", (night, day) => {
    expect(themeArt("day", night)).toBe(day);
    expect(themeArt("night", night)).toBe(night);
  });
});

describe("Backdrop", () => {
  it("day routes every plate through themeArt, with no night gradient or dimming", () => {
    render(withTheme("day", <Backdrop />));
    expect(q('[data-testid="backdrop-night-gradient"]')).toHaveLength(0);
    expect(decodedSrcs().some((s) => s.includes("/art/day/bg-far.webp"))).toBe(true);
    const styles = Array.from(document.querySelectorAll<HTMLElement>("*"))
      .map((el) => el.getAttribute("style") ?? "")
      .join(" ");
    expect(styles).toContain("/art/day/mg-fence-tile.webp");
    expect(styles).toContain("/art/day/mg-fence.webp");
    expect(styles).toContain("/art/day/fg-frame.webp");
    expect(styles).not.toMatch(/brightness\(/);
    expect(styles).not.toMatch(/url\(\/art\/(?!day\/)/);
  });

  it("day hides a missing bg-far on error and leaves the palette to show", () => {
    render(withTheme("day", <Backdrop />));
    const img = document.querySelector('[data-testid="backdrop-bg-far"] img')!;
    fireEvent.error(img);
    expect(document.querySelector('[data-testid="backdrop-bg-far"] img')).toBeNull();
  });

  it("night keeps the night gradient and plates", () => {
    render(withTheme("night", <Backdrop />));
    expect(q('[data-testid="backdrop-night-gradient"]')).toHaveLength(1);
    expect(decodedSrcs().some((s) => s.includes("/art/bg-far.webp"))).toBe(true);
    expect(decodedSrcs().some((s) => s.includes("/art/day/"))).toBe(false);
  });
});

describe("PlaceBackground", () => {
  it.each(["sky", "gate", "crypt"] as const)(
    "day %s uses the day plate over the palette and falls back on error",
    (place) => {
      render(withTheme("day", <PlaceBackground place={place} />));
      expect(q('[data-testid="day-palette"]').length).toBeGreaterThan(0);
      const srcs = decodedSrcs();
      expect(srcs).toHaveLength(1);
      expect(srcs[0]).toContain(`/art/day/place-${place}.webp`);
      expect(
        (document.querySelector('[data-testid="place-background-bleed"]') as HTMLElement).style
          .filter,
      ).toBe("none");
      fireEvent.error(document.querySelector("img")!);
      expect(document.querySelector("img")).toBeNull();
      expect(q('[data-testid="day-palette"]').length).toBeGreaterThan(0);
    },
  );

  it("night uses the night plate", () => {
    render(withTheme("night", <PlaceBackground place="crypt" />));
    expect(decodedSrcs()[0]).toContain("/art/place-crypt.webp");
    expect(decodedSrcs()[0]).not.toContain("/art/day/");
  });
});

describe("SkyArt and CryptArt", () => {
  it("SkyArt day crops use the day plate over the palette; a probe error falls back", () => {
    const layout = computeWorldLayout({ place: "sky", names: names(4), viewportW: 1280, viewportH: 800 });
    render(<SkyArt layout={layout} rows={[]} viewportW={1280} theme="day" />);
    expect(q('[data-testid="day-palette"]').length).toBeGreaterThan(0);
    const probes = Array.from(document.querySelectorAll<HTMLImageElement>('[data-testid="sky-crop-probe"]'));
    expect(probes.length).toBe(layout.strata.length);
    probes.forEach((p) => expect(p.getAttribute("src")).toBe("/art/day/place-sky.webp"));
    const first = document.querySelector<HTMLElement>('[data-testid="sky-crop-image"]')!;
    expect(first.style.backgroundImage).toContain("/art/day/place-sky.webp");
    expect(first.style.filter).not.toContain("brightness");
    fireEvent.error(probes[0]);
    expect(document.querySelector<HTMLElement>('[data-testid="sky-crop-image"]')!.style.backgroundImage).toBe("none");
  });

  it("CryptArt day crops use the day plate over the palette", () => {
    const layout = computeWorldLayout({ place: "crypt", names: names(4), viewportW: 1280, viewportH: 800 });
    render(<CryptArt layout={layout} viewportW={1280} theme="day" />);
    expect(q('[data-testid="day-palette"]').length).toBeGreaterThan(0);
    const probes = Array.from(document.querySelectorAll<HTMLImageElement>('[data-testid="crypt-crop-probe"]'));
    expect(probes.length).toBeGreaterThan(0);
    probes.forEach((p) => expect(p.getAttribute("src")).toBe("/art/day/place-crypt.webp"));
  });

  it("night crops keep night plates", () => {
    const layout = computeWorldLayout({ place: "sky", names: names(2), viewportW: 1280, viewportH: 800 });
    render(<SkyArt layout={layout} rows={[]} viewportW={1280} />);
    document
      .querySelectorAll<HTMLImageElement>('[data-testid="sky-crop-probe"]')
      .forEach((p) => expect(p.getAttribute("src")).toBe("/art/place-sky.webp"));
    expect(q('[data-testid="day-palette"]')).toHaveLength(0);
  });
});

describe("EmptyScene sky and crypt variants", () => {
  it.each([
    ["sky", "empty-sky-plate", "place-sky"],
    ["crypt", "empty-crypt-plate", "place-crypt"],
  ] as const)("day %s uses the day plate over the palette", (variant, testId, plate) => {
    render(<EmptyScene variant={variant} viewportW={1280} viewportH={800} theme="day" />);
    expect(q('[data-testid="day-palette"]').length).toBeGreaterThan(0);
    const probe = document.querySelector(`[data-testid="${testId}-probe"]`)!;
    expect(probe.getAttribute("src")).toBe(`/art/day/${plate}.webp`);
    fireEvent.error(probe);
    expect(
      document.querySelector<HTMLElement>(`[data-testid="${testId}-image"]`)!.style.backgroundImage,
    ).toBe("none");
  });

  it("night sky keeps the night plate", () => {
    render(<EmptyScene variant="sky" viewportW={1280} viewportH={800} />);
    expect(document.querySelector('[data-testid="empty-sky-plate-probe"]')!.getAttribute("src")).toBe(
      "/art/place-sky.webp",
    );
  });
});
