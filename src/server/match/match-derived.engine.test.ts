import { describe, expect, it } from "vitest";
import { simulateMatch } from "./match.engine";
import type { DeliveryEvent, MatchInput, MatchLog } from "./match.types";
import { deriveCondensedEvents, deriveResultCard, deriveScorecard } from "./match-derived.engine";
import { balancedSide } from "./match-fixture.harness";
import { delivery, inningsStart, logOf } from "./match-log.harness";
import { CondensedEventSchema, ResultCardSchema, ScorecardSchema } from "./match-stats.schema";

/**
 * A tiny hand-written Match: the home side makes 14 for 1 (a four, a wide, a six, a catch, a no-ball with two runs off
 * the bat) and the away side is bowled out for 5 by one wicket and then the log ends.
 */
const handLog = logOf(
  [
    inningsStart(1, "home"),
    delivery({ ball: 0, bowler: "B1", striker: "A1", nonStriker: "A2", batRuns: 4 }),
    delivery({
      ball: 1,
      legal: false,
      bowler: "B1",
      striker: "A1",
      nonStriker: "A2",
      extra: { kind: "wide", runs: 1 },
    }),
    delivery({ ball: 1, bowler: "B1", striker: "A1", nonStriker: "A2", batRuns: 6 }),
    delivery({
      ball: 2,
      bowler: "B1",
      striker: "A1",
      nonStriker: "A2",
      wicket: { kind: "caught", playerOut: "A1", fielder: "B2" },
    }),
    delivery({
      ball: 3,
      legal: false,
      bowler: "B1",
      striker: "A2",
      nonStriker: "A3",
      batRuns: 2,
      extra: { kind: "noBall", runs: 1 },
    }),
    inningsStart(2, "away"),
    delivery({ innings: 2, bowler: "A9", striker: "B4", nonStriker: "B2", batRuns: 4 }),
    delivery({
      innings: 2,
      ball: 1,
      bowler: "A9",
      striker: "B4",
      nonStriker: "B2",
      batRuns: 1,
    }),
    delivery({
      innings: 2,
      ball: 2,
      bowler: "A9",
      striker: "B2",
      nonStriker: "B4",
      wicket: { kind: "bowled", playerOut: "B2", fielder: null },
    }),
  ],
  { winner: "home", margin: { kind: "runs", value: 9 } },
);

describe("scorecard from a hand-written log", () => {
  const card = deriveScorecard(handLog);
  const first = card.innings[0];

  it("totals the innings, extras and wickets", () => {
    expect(first).toMatchObject({
      innings: 1,
      batting: "home",
      runs: 14,
      wickets: 1,
      legalBalls: 3,
      extras: { wides: 1, noBalls: 1 },
    });
  });

  it("gives each batter runs, balls, boundaries and how they got out", () => {
    const [a1, a2] = first.batters;
    expect(a1).toMatchObject({
      playerId: "A1",
      runs: 10,
      balls: 3,
      fours: 1,
      sixes: 1,
      out: { kind: "caught", bowlerId: "B1", fielderId: "B2" },
    });
    expect(a1.strikeRate).toBeCloseTo(333.33, 1);
    // A no-ball is faced; a wide is not.
    expect(a2).toMatchObject({ playerId: "A2", runs: 2, balls: 1, out: null });
  });

  it("gives each bowler balls, runs, wickets and economy, charging wides and no-balls to them", () => {
    expect(first.bowlers).toEqual([
      { playerId: "B1", legalBalls: 3, runs: 14, wickets: 1, economy: 28 },
    ]);
  });

  it("records the team score when each wicket fell", () => {
    expect(first.fallOfWickets).toEqual([{ wicket: 1, runs: 11, playerId: "A1" }]);
  });

  it("shows the innings over by over, with the team score at the end of each over", () => {
    expect(first.overs).toEqual([{ over: 1, runs: 14, wickets: 1, teamRuns: 14, teamWickets: 1 }]);
  });

  it("gives no bowling wicket for a run-out", () => {
    const card2 = deriveScorecard(
      logOf([
        inningsStart(1, "home"),
        delivery({
          bowler: "B1",
          wicket: { kind: "runOut", playerOut: "nonStriker", fielder: "B3" },
        }),
      ]),
    );
    expect(card2.innings[0].bowlers[0].wickets).toBe(0);
    expect(card2.innings[0].batters.find((b) => b.playerId === "nonStriker")?.out).toEqual({
      kind: "runOut",
      bowlerId: null,
      fielderId: "B3",
    });
  });

  it("leaves super overs out of the scorecard", () => {
    const card3 = deriveScorecard(
      logOf([
        inningsStart(1, "home"),
        delivery(),
        inningsStart(3, "away"),
        delivery({ innings: 3 }),
      ]),
    );
    expect(card3.innings.map((innings) => innings.innings)).toEqual([1]);
  });
});

describe("result card from a hand-written log", () => {
  const card = deriveResultCard(handLog);

  it("shows the toss, each innings and the result", () => {
    expect(card).toMatchObject({
      toss: { winner: "home", decision: "bat" },
      innings: [
        { batting: "home", runs: 14, wickets: 1, legalBalls: 3 },
        { batting: "away", runs: 5, wickets: 1, legalBalls: 3 },
      ],
      winner: "home",
      margin: { kind: "runs", value: 9 },
      superOverRounds: 0,
    });
  });

  it("names the Man of the Match as the highest scorer of Award points, favouring the winning side", () => {
    // A9 took a wicket (25 x 1.2 = 30); B1 also took one but for the losing side (25); A1 scored 10 runs (x 1.2).
    expect(card.manOfTheMatch).toBe("A9");
  });
});

/**
 * Builds a Match input for seeded tests.
 *
 * @param seed - The seed.
 * @returns The input.
 */
function input(seed: number): MatchInput {
  return {
    home: balancedSide("H", 60 + (seed % 20)),
    away: balancedSide("A", 70),
    venue: { pitch: seed % 2 === 0 ? "flat" : "spin" },
    seed,
  };
}

/** A few hundred Matches, enough to hit every kind of finish. */
const logs: MatchLog[] = Array.from({ length: 200 }, (_, index) => simulateMatch(input(index + 1)));

/**
 * Pulls the deliveries of one innings out of a log.
 *
 * @param log - The Match log.
 * @param innings - The innings number.
 * @returns The deliveries.
 */
function deliveriesOf(log: MatchLog, innings: number): DeliveryEvent[] {
  return log.events.filter(
    (event): event is DeliveryEvent => event.type === "delivery" && event.innings === innings,
  );
}

describe("consistency with the log for every tested seed", () => {
  it("scorecards add up to the deliveries", () => {
    for (const log of logs) {
      for (const innings of deriveScorecard(log).innings) {
        const balls = deliveriesOf(log, innings.innings);
        const total = balls.reduce((sum, ball) => sum + ball.batRuns + (ball.extra?.runs ?? 0), 0);
        expect(innings.runs).toBe(total);
        expect(innings.wickets).toBe(balls.filter((ball) => ball.wicket).length);
        expect(innings.legalBalls).toBe(balls.filter((ball) => ball.legal).length);
        const batterRuns = innings.batters.reduce((sum, line) => sum + line.runs, 0);
        expect(batterRuns + innings.extras.wides + innings.extras.noBalls).toBe(innings.runs);
        expect(innings.bowlers.reduce((sum, line) => sum + line.runs, 0)).toBe(innings.runs);
        expect(innings.fallOfWickets).toHaveLength(innings.wickets);
        expect(innings.overs.reduce((sum, over) => sum + over.runs, 0)).toBe(innings.runs);
        expect(innings.overs.reduce((sum, over) => sum + over.wickets, 0)).toBe(innings.wickets);
        expect(innings.overs.at(-1)).toMatchObject({
          teamRuns: innings.runs,
          teamWickets: innings.wickets,
        });
        expect(innings.batters.filter((line) => line.out).length).toBe(innings.wickets);
      }
    }
  });

  it("result cards agree with the scorecard and the log result", () => {
    for (const log of logs) {
      const card = deriveResultCard(log);
      const scorecard = deriveScorecard(log);
      expect(card.innings).toEqual(
        scorecard.innings.map((innings) => ({
          batting: innings.batting,
          runs: innings.runs,
          wickets: innings.wickets,
          legalBalls: innings.legalBalls,
        })),
      );
      expect(card.winner).toBe(log.result.winner);
      expect(card.margin).toEqual(log.result.margin);
      const everyone = new Set(
        log.events.flatMap((event) =>
          event.type === "delivery" ? [event.striker, event.bowler, event.nonStriker] : [],
        ),
      );
      expect(everyone.has(card.manOfTheMatch)).toBe(true);
      if (log.result.margin.kind === "runs" && log.result.superOverRounds === 0) {
        expect(card.innings[0].runs - card.innings[1].runs).toBe(log.result.margin.value);
      }
    }
  });

  it("produces exactly the shapes the schemas describe", () => {
    for (const log of logs.slice(0, 20)) {
      expect(ScorecardSchema.safeParse(deriveScorecard(log)).success).toBe(true);
      expect(ResultCardSchema.safeParse(deriveResultCard(log)).success).toBe(true);
      for (const event of deriveCondensedEvents(log)) {
        expect(CondensedEventSchema.safeParse(event).success).toBe(true);
      }
    }
  });

  it("refuses a log with no deliveries", () => {
    expect(() => deriveResultCard(logOf([inningsStart(1, "home")]))).toThrow(RangeError);
  });

  it("is repeatable for the same log", () => {
    expect(deriveResultCard(logs[0])).toEqual(deriveResultCard(logs[0]));
    expect(deriveCondensedEvents(logs[0])).toEqual(deriveCondensedEvents(logs[0]));
  });
});

describe("condensed events", () => {
  it("gives twelve to twenty events ending with the result", () => {
    for (const log of logs) {
      const events = deriveCondensedEvents(log);
      expect(events.length).toBeGreaterThanOrEqual(12);
      expect(events.length).toBeLessThanOrEqual(20);
      const last = events.at(-1);
      expect(last).toMatchObject({ kind: "result", winner: log.result.winner });
      expect(events.filter((event) => event.kind === "result")).toHaveLength(1);
    }
  });

  it("covers wickets and over summaries, and any milestone that happened", () => {
    for (const log of logs) {
      const events = deriveCondensedEvents(log);
      expect(events.some((event) => event.kind === "wicket")).toBe(true);
      expect(events.some((event) => event.kind === "overSummary")).toBe(true);
      const fifty = deriveScorecard(log).innings.some((innings) =>
        innings.batters.some((line) => line.runs >= 50),
      );
      expect(events.some((event) => event.kind === "milestone")).toBe(fifty);
    }
  });

  it("tells the story in order and quotes scores consistent with the log", () => {
    for (const log of logs) {
      const events = deriveCondensedEvents(log);
      const story = events.filter((event) => event.kind !== "result");
      const inningsOrder = story.map((event) => ("innings" in event ? event.innings : 0));
      expect(inningsOrder).toEqual([...inningsOrder].sort((first, second) => first - second));
      const scorecard = deriveScorecard(log);
      for (const event of story) {
        if (event.kind === "wicket" || event.kind === "overSummary") {
          const innings = scorecard.innings[event.innings - 1];
          expect(event.teamRuns).toBeLessThanOrEqual(innings.runs);
          expect(event.teamWickets).toBeLessThanOrEqual(innings.wickets);
        }
      }
    }
  });

  it("never puts an over's summary after events from a later over", () => {
    for (const log of logs) {
      const story = deriveCondensedEvents(log).filter((event) => event.kind !== "result");
      for (let index = 1; index < story.length; index += 1) {
        const before = story[index - 1];
        const after = story[index];
        if ("over" in before && "over" in after && before.innings === after.innings) {
          expect(after.over).toBeGreaterThanOrEqual(before.over);
        }
      }
    }
  });

  it("reports a hand-written milestone with the balls it took", () => {
    const fifty = logOf([
      inningsStart(1, "home"),
      ...Array.from({ length: 9 }, (_, index) =>
        delivery({ ball: index % 6, over: Math.floor(index / 6), striker: "S", batRuns: 6 }),
      ),
    ]);
    const milestone = deriveCondensedEvents(fifty).find((event) => event.kind === "milestone");
    expect(milestone).toMatchObject({ playerId: "S", runs: 50, balls: 9, innings: 1 });
  });
});
