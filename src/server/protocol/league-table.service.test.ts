import { describe, expect, it } from "vitest";
import { leagueTable } from "./league-table.service";
import type { LeagueMatchView } from "./protocol.schema";

/**
 * Builds a finished league match for tests.
 *
 * @param number - Its place in the season.
 * @param home - The home Franchise code.
 * @param away - The away Franchise code.
 * @param winner - Who won.
 * @param scores - Each side's runs, wickets and balls faced: [home batting first, away chasing].
 * @returns The match.
 */
function match(
  number: number,
  home: string,
  away: string,
  winner: "home" | "away",
  scores: { first: [number, number, number]; second: [number, number, number] },
): LeagueMatchView {
  return {
    number,
    home,
    away,
    venue: `${home} ground`,
    pitchHint: "flat",
    toss: { winner: "home", decision: "bat" },
    innings: [
      {
        batting: "home",
        runs: scores.first[0],
        wickets: scores.first[1],
        legalBalls: scores.first[2],
      },
      {
        batting: "away",
        runs: scores.second[0],
        wickets: scores.second[1],
        legalBalls: scores.second[2],
      },
    ],
    winner,
    margin: { kind: "runs", value: 1 },
    superOverRounds: 0,
    decidedByCoin: false,
    manOfTheMatch: "Someone",
    scorecard: { innings: [] },
  };
}

const CODES = ["AAA", "BBB", "CCC"];

describe("the League table", () => {
  it("lists every Franchise with nothing played at the start, in code order", () => {
    const table = leagueTable(CODES, []);
    expect(table.map((row) => row.code)).toEqual(["AAA", "BBB", "CCC"]);
    expect(table[0]).toMatchObject({ played: 0, won: 0, lost: 0, points: 0, nrr: 0, form: [] });
  });

  it("gives two points for a win and none for a loss, and orders by points", () => {
    const table = leagueTable(CODES, [
      match(1, "AAA", "BBB", "away", { first: [150, 10, 120], second: [151, 3, 100] }),
    ]);
    expect(table.map((row) => [row.code, row.points])).toEqual([
      ["BBB", 2],
      ["CCC", 0],
      ["AAA", 0],
    ]);
    expect(table[0]).toMatchObject({ played: 1, won: 1, lost: 0, form: ["W"] });
    expect(table[2]).toMatchObject({ played: 1, won: 0, lost: 1, form: ["L"] });
  });

  it("works out Net Run Rate, counting a team bowled out as having faced the full twenty overs", () => {
    // AAA scored 120 all out in 15 overs (counts as 20); BBB chased 121/2 in 15 overs.
    const table = leagueTable(CODES, [
      match(1, "AAA", "BBB", "away", { first: [120, 10, 90], second: [121, 2, 90] }),
    ]);
    /**
     * Reads a Franchise's Net Run Rate from the table.
     *
     * @param code - The Franchise code.
     * @returns Its Net Run Rate.
     */
    const rate = (code: string) => table.find((row) => row.code === code)?.nrr ?? 0;
    expect(rate("BBB")).toBeCloseTo(121 / 15 - 120 / 20, 5);
    expect(rate("AAA")).toBeCloseTo(120 / 20 - 121 / 15, 5);
  });

  it("breaks a tie on points with Net Run Rate, then with the code", () => {
    const table = leagueTable(CODES, [
      match(1, "AAA", "CCC", "home", { first: [200, 4, 120], second: [100, 9, 120] }),
      match(2, "BBB", "CCC", "home", { first: [150, 4, 120], second: [140, 9, 120] }),
    ]);
    expect(table.map((row) => row.code)).toEqual(["AAA", "BBB", "CCC"]);
  });

  it("shows only the last five results as form, oldest first", () => {
    const wins = Array.from({ length: 6 }, (_, index) =>
      match(index + 1, "AAA", "BBB", index === 0 ? "away" : "home", {
        first: [150, 5, 120],
        second: [100, 5, 120],
      }),
    );
    expect(leagueTable(CODES, wins).find((row) => row.code === "AAA")?.form).toEqual([
      "W",
      "W",
      "W",
      "W",
      "W",
    ]);
  });
});
