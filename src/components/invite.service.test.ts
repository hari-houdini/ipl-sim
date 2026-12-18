import { describe, expect, it } from "vitest";
import { canShare, inviteLink, spellCode } from "./invite.service";

describe("spellCode", () => {
  it("separates every character so a screen reader says them one by one", () => {
    expect(spellCode("K74Q2M")).toBe("K, 7, 4, Q, 2, M");
  });
});

describe("inviteLink", () => {
  it("is the Lobby page address on the site the person is using", () => {
    expect(inviteLink("https://ipl.example", "K74Q2M")).toBe("https://ipl.example/lobby/K74Q2M");
  });
});

describe("canShare", () => {
  it("is true only where the browser can share", () => {
    expect(canShare({ share: () => Promise.resolve() })).toBe(true);
    expect(canShare({})).toBe(false);
  });
});
