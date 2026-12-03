// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let mockTheme: "day" | "night" = "day";
vi.mock("@/components/scene/ThemeProvider", () => ({
  useTheme: () => ({ theme: mockTheme, setTheme: () => {} }),
}));

import ShellBackdrop from "@/components/scene/ShellBackdrop";

afterEach(cleanup);

describe("ShellBackdrop in day", () => {
  it("keeps the day palette and loads the day gate plate (no night art)", () => {
    mockTheme = "day";
    render(<ShellBackdrop image="place-gate" />);
    expect(screen.getByTestId("day-palette")).toBeTruthy();
    const img = screen.getByTestId("shell-backdrop").querySelector("img");
    expect(img).not.toBeNull();
    expect(decodeURIComponent(img!.getAttribute("src") ?? "")).toContain("/art/day/place-gate.webp");
    expect(decodeURIComponent(img!.getAttribute("src") ?? "")).not.toMatch(/\/art\/place-gate/);
  });

  it("falls back to the palette when the day plate fails to load", () => {
    mockTheme = "day";
    render(<ShellBackdrop image="place-gate" />);
    fireEvent.error(screen.getByTestId("shell-backdrop").querySelector("img")!);
    expect(screen.getByTestId("shell-backdrop").querySelector("img")).toBeNull();
    expect(screen.getByTestId("day-palette")).toBeTruthy();
  });

  it("keeps the night plate at night", () => {
    mockTheme = "night";
    render(<ShellBackdrop image="place-gate" />);
    expect(screen.queryByTestId("day-palette")).toBeNull();
    expect(screen.getByTestId("shell-backdrop").querySelector("img")).not.toBeNull();
  });
});
