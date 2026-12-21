/**
 * TravelStage skip keys: Escape, Enter and Space jump to the end of a running
 * travel (cut + done, exactly once); Tab and other keys do not.
 *
 * jsdom has no Web Animations, so `Element.prototype.animate` is stubbed with
 * animations that never finish on their own: the travel only ends by a skip.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

vi.mock("@/lib/fog-texture", () => ({
  fogTextureUrl: () => null,
  fogTextureServerSnapshot: () => null,
  subscribeFogTexture: () => () => {},
}));

import { TravelStage, type TravelSpec } from "@/components/scene/TravelTransition";

const proto = Element.prototype as unknown as { animate?: unknown };
const original = proto.animate;

beforeEach(() => {
  proto.animate = function animate() {
    return {
      finished: new Promise(() => {}),
      cancel: () => {},
      finish: () => {},
    };
  };
});

afterEach(() => {
  cleanup();
  proto.animate = original;
});

const travel: TravelSpec = { from: "map", to: "gate", place: "gate", direction: "in" };

function setup() {
  const onCut = vi.fn();
  const onDone = vi.fn();
  const utils = render(
    <TravelStage
      travel={travel}
      reducedMotion={false}
      view="map"
      idle={null}
      from={<div data-testid="from-view" />}
      to={<div data-testid="to-view" />}
      onCut={onCut}
      onDone={onDone}
    />,
  );
  return { onCut, onDone, ...utils };
}

const press = (key: string) =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });

describe("TravelStage skip keys", () => {
  it.each(["Escape", "Enter", " "])("%j skips to the end", (key) => {
    const { onCut, onDone } = setup();
    expect(onDone).not.toHaveBeenCalled();
    press(key);
    expect(onCut).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    press(key);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it.each(["Tab", "ArrowDown", "a"])("%j does not skip", (key) => {
    const { onCut, onDone } = setup();
    press(key);
    expect(onCut).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("ignores key repeats", () => {
    const { onDone } = setup();
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", repeat: true }));
    });
    expect(onDone).not.toHaveBeenCalled();
  });

  it("shows the source view until the cut, then the destination", () => {
    const { getByTestId, queryByTestId } = setup();
    expect(getByTestId("from-view")).toBeTruthy();
    press("Escape");
    const to = getByTestId("to-view");
    expect(to.closest("[inert]")).toBeNull();
    expect(queryByTestId("travel-transition")).toBeTruthy(); // parent clears travel
  });
});
