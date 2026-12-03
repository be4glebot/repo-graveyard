import { describe, expect, it } from "vitest";

import { DAY_SPRITE_OPACITY, daySprite } from "@/lib/day-sprites";

describe("daySprite", () => {
  it("maps each category to its single sprite", () => {
    expect(daySprite("ghost")).toBe("/art/day/spirit.webp");
    expect(daySprite("zombie")).toBe("/art/day/statue.webp");
    expect(daySprite("risen")).toBe("/art/day/waking.webp");
    expect(daySprite("coffin")).toBe("/art/day/keepsake.webp");
  });

  it("returns null for tombstone (keeps tomb-arch-fresh)", () => {
    expect(daySprite("tombstone")).toBeNull();
  });

  it("uses a fixed opacity", () => {
    expect(DAY_SPRITE_OPACITY).toBe(1);
  });
});
