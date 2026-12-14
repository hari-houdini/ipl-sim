import { describe, expect, it } from "vitest";
import { BidCommand, LobbyCode, SayCommand } from "./room-command.schema";

describe("Lobby code", () => {
  it.each(["ABC123", "ZZZZZZ", "234567"])("accepts %s", (code) => {
    expect(LobbyCode.safeParse(code).success).toBe(true);
  });
  it.each(["abc123", "ABC12", "ABC1234", "ABC 12", "ABC-12", ""])("rejects %j", (code) => {
    expect(LobbyCode.safeParse(code).success).toBe(false);
  });
});

describe("room commands", () => {
  it("accepts a short message and trims it", () => {
    expect(SayCommand.parse({ text: "  hi " })).toEqual({ text: "hi" });
  });
  it("rejects an empty, overlong or non-text message", () => {
    for (const text of ["", "   ", "x".repeat(201), 5])
      expect(SayCommand.safeParse({ text }).success).toBe(false);
  });
  it("accepts a bid with a bidder and a whole positive amount", () => {
    expect(BidCommand.parse({ bidder: "A", amount: 100 })).toEqual({ bidder: "A", amount: 100 });
  });
  it("rejects a bid with no bidder, a zero, negative or fractional amount", () => {
    for (const bad of [
      { amount: 1 },
      { bidder: "A", amount: 0 },
      { bidder: "A", amount: -5 },
      { bidder: "A", amount: 1.5 },
    ]) {
      expect(BidCommand.safeParse(bad).success).toBe(false);
    }
  });
});
