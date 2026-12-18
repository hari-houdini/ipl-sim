import { describe, expect, it } from "vitest";
import { tabForKey } from "./rocker.service";

describe("tabForKey", () => {
  it("moves right and left, wrapping round the ends", () => {
    expect(tabForKey("ArrowRight", 0, 2)).toBe(1);
    expect(tabForKey("ArrowRight", 1, 2)).toBe(0);
    expect(tabForKey("ArrowLeft", 0, 2)).toBe(1);
    expect(tabForKey("ArrowLeft", 1, 2)).toBe(0);
  });

  it("treats up and down like left and right", () => {
    expect(tabForKey("ArrowDown", 0, 2)).toBe(1);
    expect(tabForKey("ArrowUp", 0, 2)).toBe(1);
  });

  it("jumps to the first and last tab with Home and End", () => {
    expect(tabForKey("Home", 1, 3)).toBe(0);
    expect(tabForKey("End", 0, 3)).toBe(2);
  });

  it("ignores every other key", () => {
    expect(tabForKey("a", 0, 2)).toBeNull();
    expect(tabForKey("Tab", 0, 2)).toBeNull();
  });
});
