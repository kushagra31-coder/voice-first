import { describe, expect, it } from "vitest";
import { AUTOPLAY_DURATION_MS, autoplayY, shouldAutoplay } from "./autoplay";

describe("shouldAutoplay", () => {
  it("is true only for autoplay=1", () => {
    expect(shouldAutoplay("?autoplay=1")).toBe(true);
    expect(shouldAutoplay("?autoplay=0")).toBe(false);
    expect(shouldAutoplay("")).toBe(false);
  });
});

describe("autoplayY", () => {
  it("moves linearly and clamps at the bottom", () => {
    expect(autoplayY(0, 1000, 0, 1000)).toBe(0);
    expect(autoplayY(0, 1000, 500, 1000)).toBe(500);
    expect(autoplayY(0, 1000, 5000, 1000)).toBe(1000);
    expect(autoplayY(0, 1000, -10, 1000)).toBe(0);
  });

  it("reaches the bottom at the default duration", () => {
    expect(autoplayY(0, 4000, AUTOPLAY_DURATION_MS)).toBe(4000);
  });

  it("handles a page shorter than the viewport", () => {
    expect(autoplayY(0, -20, 100)).toBe(0);
  });
});
