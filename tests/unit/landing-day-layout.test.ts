import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  CASTLE_GATE_REGION,
  LANDING_ROWS_PCT,
  landingBlockBands,
  landingRowsCss,
} from "@/lib/landing-day";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("day landing layout", () => {
  it("rows add up to the whole viewport", () => {
    const { title, castle, form } = LANDING_ROWS_PCT;
    expect(title + castle + form).toBe(100);
  });

  it("the form block is in the lower 35%", () => {
    expect(landingBlockBands().form.top).toBeGreaterThanOrEqual(0.65);
  });

  it("title and form blocks never overlap the castle/gate region vertically", () => {
    const { title, form } = landingBlockBands();
    const castle = CASTLE_GATE_REGION;
    expect(title.bottom).toBeLessThanOrEqual(castle.top);
    expect(form.top).toBeGreaterThanOrEqual(castle.bottom);
  });

  it("the castle region is centred", () => {
    expect(CASTLE_GATE_REGION.left + CASTLE_GATE_REGION.right).toBeCloseTo(1);
  });

  it("the page builds its rows from the constants, with the castle row empty", () => {
    const page = src("app/page.tsx");
    expect(page).toContain("landingRowsCss()");
    expect(landingRowsCss()).toBe("30fr 35fr 35fr");
    const hero = page.slice(page.indexOf("<main"), page.indexOf("</main>"));
    const titleAt = hero.indexOf("landing-title-block");
    const castleAt = hero.indexOf("landing-castle-row");
    const formAt = hero.indexOf("landing-form-block");
    expect(titleAt).toBeGreaterThan(-1);
    expect(castleAt).toBeGreaterThan(titleAt);
    expect(formAt).toBeGreaterThan(castleAt);
    // h1 sits in the title block, input and button in the form block.
    expect(hero.indexOf("<h1")).toBeGreaterThan(titleAt);
    expect(hero.indexOf("<h1")).toBeLessThan(castleAt);
    expect(hero.indexOf("<UsernameForm")).toBeGreaterThan(formAt);
    expect(hero.indexOf("ThemedButton")).toBeGreaterThan(formAt);
  });
});
