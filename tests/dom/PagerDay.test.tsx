// @vitest-environment jsdom
// Day pager: a disabled control (one-plot place) must not read as pale (task 18.3 b).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Pager from "@/components/scene/Pager";
import { ThemeProvider } from "@/components/scene/ThemeProvider";

afterEach(cleanup);

describe("Pager disabled opacity", () => {
  it("day uses opacity-70 on disabled controls", () => {
    render(
      <ThemeProvider initialTheme="day">
        <Pager plotIndex={0} plotCount={1} onPlotChange={() => {}} />
      </ThemeProvider>,
    );
    for (const id of ["pager-nearer", "pager-deeper"]) {
      const cls = screen.getByTestId(id).className;
      expect(cls).toContain("disabled:opacity-70");
      expect(cls).not.toContain("disabled:opacity-40");
    }
  });

  it("night keeps opacity-40", () => {
    render(<Pager plotIndex={0} plotCount={1} onPlotChange={() => {}} />);
    expect(screen.getByTestId("pager-nearer").className).toContain("disabled:opacity-40");
  });
});
