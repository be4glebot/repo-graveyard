// @vitest-environment jsdom
/**
 * DOM tests for the Lights toggle cutscene (task 17.6): sequence timings, skip
 * by click and Escape, reduced motion, toggle disabled while it plays, final
 * theme, cleanup and the safety timeout. Fake timers throughout.
 */
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ThemeTransition, {
  SAFETY_MS,
  useThemeTransition,
} from "@/components/scene/ThemeTransition";
import Toggle from "@/components/ui/Toggle";
import type { Theme } from "@/lib/theme-art";
import { DAY_COMMIT_AT_MS, FLASH_AT_MS, NIGHT_COMMIT_AT_MS } from "@/lib/theme-transition";

function Harness({
  initial = "day",
  reduced = false,
  onFlash,
}: {
  initial?: Theme;
  reduced?: boolean;
  onFlash?: () => void;
}) {
  const [theme, setTheme] = useState<Theme>(initial);
  const tt = useThemeTransition({ theme, setTheme, reducedMotion: reduced, onFlash });
  return (
    <div data-testid="root" data-theme={theme}>
      <Toggle
        label="Lights on"
        pressed={theme === "day"}
        onChange={(on) => tt.request(on ? "day" : "night")}
        disabled={tt.transitioning}
      />
      <ThemeTransition
        plan={tt.plan}
        stage={tt.stage}
        reducedMotion={reduced}
        onSkip={tt.skip}
      />
    </div>
  );
}

const toggle = () => screen.getByRole("switch", { name: /lights on/i }) as HTMLButtonElement;
const themeNow = () => screen.getByTestId("root").getAttribute("data-theme");
const overlay = () => screen.queryByTestId("theme-transition");
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const click = () => act(() => void fireEvent.click(toggle()));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("day to night", () => {
  it("plays the sequence in order and commits night at 2.6 s", () => {
    render(<Harness />);
    expect(overlay()).toBeNull(); // no cutscene on mount

    click();
    expect(overlay()?.getAttribute("data-direction")).toBe("to-night");
    expect(screen.getByTestId("tt-dusk")).toBeTruthy();
    expect(screen.queryByTestId("tt-flash")).toBeNull();

    advance(800);
    expect(screen.queryByTestId("tt-dusk")).toBeNull();
    expect(themeNow()).toBe("day");

    advance(FLASH_AT_MS - 800);
    expect(screen.getByTestId("tt-flash")).toBeTruthy();
    expect(screen.queryByTestId("tt-fog")).toBeNull();

    advance(300);
    expect(screen.queryByTestId("tt-flash")).toBeNull();
    expect(screen.getByTestId("tt-fog")).toBeTruthy();
    expect(screen.getByTestId("tt-moon")).toBeTruthy();
    expect(themeNow()).toBe("day");

    advance(NIGHT_COMMIT_AT_MS - 1900);
    expect(themeNow()).toBe("night");
    expect(screen.getByTestId("tt-fog")).toBeTruthy(); // thinning

    advance(400);
    expect(overlay()).toBeNull();
    expect(themeNow()).toBe("night");
  });

  it("calls onFlash once at the flash step", () => {
    const onFlash = vi.fn();
    render(<Harness onFlash={onFlash} />);
    click();
    advance(FLASH_AT_MS - 1);
    expect(onFlash).not.toHaveBeenCalled();
    advance(1);
    expect(onFlash).toHaveBeenCalledTimes(1);
    advance(2000);
    expect(onFlash).toHaveBeenCalledTimes(1);
  });

  it("disables the toggle while it plays and re-enables it after", () => {
    render(<Harness />);
    expect(toggle().disabled).toBe(false);
    click();
    expect(toggle().disabled).toBe(true);
    click(); // rapid toggle ignored
    advance(1000);
    expect(toggle().disabled).toBe(true);
    advance(2000);
    expect(toggle().disabled).toBe(false);
    expect(themeNow()).toBe("night");
  });
});

describe("night to day", () => {
  it("commits day at 800 ms and is done by 1.2 s", () => {
    render(<Harness initial="night" />);
    click();
    expect(overlay()?.getAttribute("data-direction")).toBe("to-day");
    expect(screen.getByTestId("tt-sunrise")).toBeTruthy();
    advance(DAY_COMMIT_AT_MS - 1);
    expect(themeNow()).toBe("night");
    advance(1);
    expect(themeNow()).toBe("day");
    advance(400);
    expect(overlay()).toBeNull();
    expect(toggle().disabled).toBe(false);
  });
});

describe("skip", () => {
  it("click on the overlay jumps to the final theme at once", () => {
    render(<Harness />);
    click();
    advance(500);
    act(() => void fireEvent.click(screen.getByTestId("theme-transition")));
    expect(themeNow()).toBe("night");
    expect(overlay()).toBeNull();
    expect(toggle().disabled).toBe(false);
    advance(5000);
    expect(themeNow()).toBe("night");
  });

  it("Escape jumps to the final theme and a second skip is harmless", () => {
    render(<Harness initial="night" />);
    click();
    advance(100);
    act(() => void fireEvent.keyDown(window, { key: "Escape" }));
    expect(themeNow()).toBe("day");
    expect(overlay()).toBeNull();
    act(() => void fireEvent.keyDown(window, { key: "Escape" }));
    expect(themeNow()).toBe("day");
  });
});

describe("reduced motion", () => {
  it("shows only a 200 ms crossfade, no cutscene layers", () => {
    render(<Harness reduced />);
    click();
    expect(screen.getByTestId("tt-crossfade")).toBeTruthy();
    for (const id of ["tt-dusk", "tt-veil", "tt-flash", "tt-fog", "tt-moon", "tt-sun"]) {
      expect(screen.queryByTestId(id)).toBeNull();
    }
    advance(99);
    expect(themeNow()).toBe("day");
    advance(1);
    expect(themeNow()).toBe("night");
    advance(100);
    expect(overlay()).toBeNull();
    expect(toggle().disabled).toBe(false);
  });
});

describe("safety and cleanup", () => {
  it("applies the theme at once when matchMedia is unavailable", () => {
    vi.stubGlobal("matchMedia", undefined);
    render(<Harness />);
    click();
    expect(themeNow()).toBe("night");
    expect(overlay()).toBeNull();
  });

  it("never plays past total + safety margin", () => {
    render(<Harness />);
    click();
    advance(3000 + SAFETY_MS);
    expect(overlay()).toBeNull();
    expect(themeNow()).toBe("night");
    expect(toggle().disabled).toBe(false);
  });

  it("clears its timers on unmount without touching the theme afterwards", () => {
    const { unmount } = render(<Harness />);
    click();
    advance(500);
    unmount();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    advance(5000);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
