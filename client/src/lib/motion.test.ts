import { describe, it, expect } from "vitest";
import {
  routeMotion,
  scoreReveal,
  screenExit,
  screenEnter,
  ringColor,
  haptic,
  time,
  fade,
} from "./motion";
describe("motion", () => {
  it("uses a bounded monotone score", () => {
    expect(scoreReveal(-1)).toBe(0);
    expect(scoreReveal(1)).toBe(1);
    for (let i = 1; i <= 100; i++)
      expect(scoreReveal(i / 100)).toBeGreaterThanOrEqual(
        scoreReveal((i - 1) / 100)
      );
  });
  it("respects the two score thresholds", () =>
    expect([39, 40, 69, 70].map(ringColor)).toEqual([
      "var(--berry)",
      "var(--white)",
      "var(--white)",
      "var(--lemon)",
    ]));
  it("mirrors forward and reverse", () => {
    expect(screenExit(1).x).toBeLessThan(0);
    expect(screenEnter(-1).x).toBeLessThan(0);
    expect(time.base).toBeLessThanOrEqual(0.3);
  });
  it("only fades with motion reduced", () => {
    expect(routeMotion(true)).toEqual(fade);
    expect(Object.keys(routeMotion(true).animate)).toEqual(["opacity"]);
  });
  it("does not require a native bridge on web", () =>
    expect(() => haptic("success")).not.toThrow());
});
