import { describe, expect, it } from "vitest";
import type { LeagueMatchView } from "../server/protocol/protocol.schema";
import {
  dismissalText,
  extrasText,
  formatNrr,
  formatOvers,
  resultSentence,
  scoreLine,
  tossSentence,
} from "./league-text.service";

/** A finished match in which MI batted first and lost to CSK by four wickets. */
const MATCH: LeagueMatchView = {
  number: 3,
  home: "CSK",
  away: "MI",
  venue: "MA Chidambaram Stadium",
  pitchHint: "Expect the ball to grip and turn.",
  toss: { winner: "away", decision: "bat" },
  innings: [
    { batting: "away", runs: 150, wickets: 7, legalBalls: 120 },
    { batting: "home", runs: 151, wickets: 6, legalBalls: 117 },
  ],
  winner: "home",
  margin: { kind: "wickets", value: 4 },
  superOverRounds: 0,
  decidedByCoin: false,
  manOfTheMatch: "A Batter",
  scorecard: { innings: [] },
};

describe("describing a league match in words", () => {
  it("writes overs the way cricket does", () => {
    expect(formatOvers(120)).toBe("20");
    expect(formatOvers(117)).toBe("19.3");
    expect(formatOvers(6)).toBe("1");
  });

  it("says who won the toss and what they chose", () => {
    expect(tossSentence(MATCH)).toBe("MI won the toss and chose to bat.");
    expect(tossSentence({ ...MATCH, toss: { winner: "home", decision: "field" } })).toBe(
      "CSK won the toss and chose to field.",
    );
  });

  it("writes each innings as a score line, in batting order", () => {
    expect(scoreLine(MATCH)).toEqual(["MI 150/7 (20 overs)", "CSK 151/6 (19.3 overs)"]);
  });

  it("says who won and by how much", () => {
    expect(resultSentence(MATCH)).toBe("CSK won by 4 wickets.");
    expect(resultSentence({ ...MATCH, winner: "away", margin: { kind: "runs", value: 1 } })).toBe(
      "MI won by 1 run.",
    );
    expect(
      resultSentence({ ...MATCH, margin: { kind: "superOver", value: 0 }, superOverRounds: 1 }),
    ).toBe("CSK won in a super over.");
  });

  it("writes Net Run Rate with a sign and three decimals", () => {
    expect(formatNrr(0.4567)).toBe("+0.457");
    expect(formatNrr(-1.2)).toBe("-1.200");
    expect(formatNrr(0)).toBe("0.000");
  });

  it("writes how a batter was out the way a scorecard does", () => {
    expect(dismissalText(null)).toBe("not out");
    expect(dismissalText({ kind: "bowled", bowler: "Ann", fielder: null })).toBe("b Ann");
    expect(dismissalText({ kind: "lbw", bowler: "Ann", fielder: null })).toBe("lbw b Ann");
    expect(dismissalText({ kind: "caught", bowler: "Ann", fielder: "Bo" })).toBe("c Bo b Ann");
    expect(dismissalText({ kind: "caught", bowler: "Ann", fielder: null })).toBe("c b Ann");
    expect(dismissalText({ kind: "caught", bowler: "Ann", fielder: "Ann" })).toBe("c & b Ann");
    expect(dismissalText({ kind: "stumped", bowler: "Ann", fielder: "Bo" })).toBe("st Bo b Ann");
    expect(dismissalText({ kind: "runOut", bowler: null, fielder: "Bo" })).toBe("run out (Bo)");
    expect(dismissalText({ kind: "runOut", bowler: null, fielder: null })).toBe("run out");
  });

  it("totals the extras and says what they were", () => {
    expect(extrasText({ wides: 4, noBalls: 1 })).toBe("Extras: 5 (4 wides, 1 no-ball)");
    expect(extrasText({ wides: 1, noBalls: 0 })).toBe("Extras: 1 (1 wide, 0 no-balls)");
  });
});
