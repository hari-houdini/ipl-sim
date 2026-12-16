import { describe, expect, it } from "vitest";
import type { CricketerView } from "./protocol.schema";
import { bidRefusal, stillNeeded, tallySquad } from "./squad-rules.service";

/**
 * Builds a Cricketer with the facts the rules care about.
 *
 * @param role - Their Role.
 * @param country - Where they are from.
 * @param capped - Whether they have played for India.
 * @returns A Cricketer.
 */
function cricketer(role: CricketerView["role"], country = "India", capped = true): CricketerView {
  return {
    id: `${role}-${country}-${capped}`,
    name: "Test",
    role,
    country,
    capped,
    basePriceLakh: 20,
    overall: 70,
  };
}

/**
 * Builds a Squad of the same kind of Cricketer.
 *
 * @param count - How many.
 * @param role - Their Role.
 * @param country - Where they are from.
 * @param capped - Whether they are capped.
 * @returns The Squad.
 */
function many(count: number, role: CricketerView["role"], country = "India", capped = true) {
  return Array.from({ length: count }, () => cricketer(role, country, capped));
}

describe("how a Squad stands against the rules", () => {
  it("counts Roles, Overseas and Uncapped Indian Cricketers", () => {
    const tally = tallySquad([
      cricketer("Batter"),
      cricketer("Bowler", "Australia"),
      cricketer("Bowler", "India", false),
    ]);
    expect(tally).toEqual({
      roles: { Batter: 1, Wicketkeeper: 0, "All-rounder": 0, Bowler: 2 },
      overseas: 1,
      uncappedIndian: 1,
      size: 3,
    });
  });

  it("an empty Squad still needs the most Cricketers of any single minimum, which is eleven in Roles", () => {
    expect(stillNeeded(tallySquad([]))).toBe(11);
  });

  it("needs fewer as Roles, Overseas and Uncapped minimums are met", () => {
    const squad = [
      ...many(3, "Batter"),
      ...many(2, "Wicketkeeper"),
      ...many(2, "All-rounder"),
      ...many(4, "Bowler"),
    ];
    expect(stillNeeded(tallySquad(squad))).toBe(4);
  });
});

describe("why a bid is refused", () => {
  it("allows an ordinary bid", () => {
    expect(bidRefusal([], cricketer("Batter"), 10_000, 200)).toBeNull();
  });

  it("refuses a full Squad first", () => {
    expect(bidRefusal(many(15, "Batter"), cricketer("Bowler"), 10_000, 200)).toBe("squad_full");
  });

  it("refuses a Role already at its maximum", () => {
    expect(bidRefusal(many(7, "Batter"), cricketer("Batter"), 10_000, 200)).toBe("role_full");
    expect(bidRefusal(many(7, "Batter"), cricketer("Bowler"), 10_000, 200)).toBeNull();
  });

  it("refuses a seventh Overseas Cricketer, but not an Indian one", () => {
    const squad = many(6, "Bowler", "Australia");
    expect(bidRefusal(squad, cricketer("Batter", "England"), 10_000, 200)).toBe("overseas_full");
    expect(bidRefusal(squad, cricketer("Batter"), 10_000, 200)).toBeNull();
  });

  it("refuses a bid above the Purse", () => {
    expect(bidRefusal([], cricketer("Batter"), 100, 200)).toBe("not_enough_purse");
  });

  it("refuses a bid that leaves too little to reach the minimums at the lowest Base Price", () => {
    // An empty Squad buying a Batter still needs 10 more, so at least 200 lakh must stay in the Purse.
    expect(bidRefusal([], cricketer("Batter"), 1000, 801)).toBe("purse_reserve");
    expect(bidRefusal([], cricketer("Batter"), 1000, 800)).toBeNull();
  });
});
