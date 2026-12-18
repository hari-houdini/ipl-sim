import { describe, expect, it } from "vitest";
import { ambientAttributes } from "./ambient.service";

describe("ambientAttributes", () => {
  it("is empty until the page knows a Phase or a Locked Franchise, so every first frame is neutral", () => {
    expect(ambientAttributes({})).toEqual({});
  });

  it("passes a known Phase through as data-phase", () => {
    expect(ambientAttributes({ phase: "auction" })).toEqual({ "data-phase": "auction" });
  });

  it("passes a Locked Franchise code through as data-franchise", () => {
    expect(ambientAttributes({ franchise: "CSK" })).toEqual({ "data-franchise": "CSK" });
  });

  it("sets both together", () => {
    expect(ambientAttributes({ phase: "league", franchise: "MI" })).toEqual({
      "data-phase": "league",
      "data-franchise": "MI",
    });
  });

  it("ignores a Phase or Franchise it does not know instead of writing it into the page", () => {
    expect(ambientAttributes({ phase: "bogus", franchise: "XYZ" })).toEqual({});
    expect(ambientAttributes({ franchise: "csk" })).toEqual({});
  });
});
