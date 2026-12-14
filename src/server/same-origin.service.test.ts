import { describe, expect, it } from "vitest";
import { isSameOrigin } from "./same-origin.service";

describe("same-origin check for streaming connections", () => {
  const url = "https://ipl.example/lobby/ABC123/events";

  it("accepts a request from the same site", () => {
    expect(isSameOrigin(url, "https://ipl.example")).toBe(true);
  });
  it("accepts a request with no Origin header, such as a plain GET from the same page or a script", () => {
    expect(isSameOrigin(url, null)).toBe(true);
  });
  it("rejects another site, another port, another scheme and a junk value", () => {
    for (const origin of [
      "https://evil.example",
      "https://ipl.example:8443",
      "http://ipl.example",
      "null",
      "not a url",
    ]) {
      expect(isSameOrigin(url, origin)).toBe(false);
    }
  });

  it("can insist on an Origin, as a WebSocket upgrade from a browser always has one", () => {
    expect(isSameOrigin(url, null, { originRequired: true })).toBe(false);
    expect(isSameOrigin(url, "https://ipl.example", { originRequired: true })).toBe(true);
  });
});
