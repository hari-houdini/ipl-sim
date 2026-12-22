import { describe, expect, it } from "vitest";
import { computeAwards } from "./award-stats.engine";
import { AWARD_WEIGHTS } from "./award-weights.const";
import { simulateMatch } from "./match.engine";
import type { DeliveryEvent } from "./match.types";
import { balancedSide } from "./match-fixture.harness";
import { delivery, inningsStart, logOf } from "./match-log.harness";
import type { AwardPlayer, AwardWeights, SeasonMatch } from "./match-stats.schema";

/** Plain weights so hand-worked sums are easy: no multipliers and a small price penalty. */
const SIMPLE: AwardWeights = {
  run: 1,
  wicket: 10,
  fieldingAction: 5,
  winningSideMultiplier: 1,
  captainMultiplier: 2,
  viceCaptainMultiplier: 1.5,
  stage: { league: 1, qualifier: 1, eliminator: 1, final: 1 },
  pricePerLakh: 0.05,
};

/**
 * A hand-written innings where two batters tie on runs and two bowlers tie on wickets: X scores 6 off 2 balls and
 * Y scores 6 off 3; Q1 takes a wicket for 6 off 2 balls and Q2 takes one for 6 off 3.
 */
const tieLog = logOf([
  inningsStart(1, "home"),
  delivery({ ball: 0, bowler: "Q1", striker: "X", batRuns: 6 }),
  delivery({
    ball: 1,
    bowler: "Q1",
    striker: "X",
    wicket: { kind: "bowled", playerOut: "X", fielder: null },
  }),
  delivery({ ball: 2, bowler: "Q2", striker: "Y", batRuns: 4 }),
  delivery({ ball: 3, bowler: "Q2", striker: "Y", batRuns: 2 }),
  delivery({
    ball: 4,
    bowler: "Q2",
    striker: "Y",
    wicket: { kind: "bowled", playerOut: "Y", fielder: null },
  }),
  inningsStart(2, "away"),
]);

const tiePlayers: AwardPlayer[] = [
  { id: "X", franchiseId: "H", uncapped: false, pricePaidLakh: 100 },
  { id: "Y", franchiseId: "H", uncapped: true, pricePaidLakh: 20 },
  { id: "Q1", franchiseId: "A", uncapped: false, pricePaidLakh: 200 },
  { id: "Q2", franchiseId: "A", uncapped: false, pricePaidLakh: 120 },
];
const tieSeason: SeasonMatch[] = [{ stage: "league", log: tieLog }];

describe("awards from a hand-written season", () => {
  const awards = computeAwards(tieSeason, tiePlayers, SIMPLE);

  it("gives the Orange Cap to the most runs, splitting a tie by strike rate", () => {
    expect(awards.orangeCap).toEqual({ playerId: "X", value: 6 });
  });

  it("gives the Purple Cap to the most wickets, splitting a tie by economy", () => {
    expect(awards.purpleCap).toEqual({ playerId: "Q2", value: 1 });
  });

  it("gives Most Valuable Cricketer to the most points, splitting a tie by strike rate then economy", () => {
    // Q1 and Q2 both have 10 points; Q2's economy is better.
    expect(awards.mostValuable).toEqual({ playerId: "Q2", value: 10 });
  });

  it("gives Emerging Cricketer to the best Uncapped Cricketer", () => {
    expect(awards.emerging).toEqual({ playerId: "Y", value: 6 });
  });

  it("gives Best Buy to the most points above the price paid", () => {
    // Y: 6 - 20 x 0.05 = 5; X: 6 - 5 = 1; Q1: 10 - 10 = 0; Q2: 10 - 6 = 4.
    expect(awards.bestBuy).toEqual({ playerId: "Y", value: 5 });
  });

  it("gives the Squad-value award to the Franchise whose Squad earned most above its price", () => {
    // H: 1 + 5 = 6; A: 0 + 4 = 4.
    expect(awards.squadValue).toEqual({ franchiseId: "H", value: 6 });
  });

  it("lists every player's season totals", () => {
    expect(awards.players.find((stats) => stats.playerId === "Y")).toMatchObject({
      runs: 6,
      ballsFaced: 3,
      strikeRate: 200,
      points: 6,
    });
  });
});

describe("Purple Cap tie-break", () => {
  it("splits a wickets tie by bowling economy before batting strike rate", () => {
    // Q1 also bats at a strike rate of 400, but Q2 bowls the cheaper wicket.
    const events = [
      ...tieLog.events.slice(1),
      delivery({ innings: 2, striker: "Q1", bowler: "Z", batRuns: 4 }),
    ];
    const awards = computeAwards([{ stage: "league", log: logOf(events) }], tiePlayers, SIMPLE);
    expect(awards.purpleCap).toEqual({ playerId: "Q2", value: 1 });
  });
});

describe("weights and stages", () => {
  it("changes the outputs when the weights change", () => {
    const wicketsOnly = computeAwards(tieSeason, tiePlayers, { ...SIMPLE, run: 0, wicket: 100 });
    expect(wicketsOnly.mostValuable?.playerId).toBe("Q2");
    expect(wicketsOnly.mostValuable?.value).toBe(100);
    const runsOnly = computeAwards(tieSeason, tiePlayers, { ...SIMPLE, wicket: 0 });
    expect(runsOnly.mostValuable).toEqual({ playerId: "X", value: 6 });
  });

  it("counts a later stage for more and a winning side for more", () => {
    const final = computeAwards([{ stage: "final", log: tieLog }], tiePlayers, {
      ...SIMPLE,
      stage: { ...SIMPLE.stage, final: 2 },
      winningSideMultiplier: 1.5,
    });
    // Home won (default log result), so X scored 6 x 1.5 x 2.
    expect(final.players.find((stats) => stats.playerId === "X")?.points).toBe(18);
    expect(final.players.find((stats) => stats.playerId === "Q1")?.points).toBe(20);
  });

  it("counts a captain's points twice and a vice captain's one and a half times", () => {
    const [batterX, batterY, ...bowlers] = tiePlayers;
    const awards = computeAwards(
      tieSeason,
      [{ ...batterX, armband: "captain" }, { ...batterY, armband: "viceCaptain" }, ...bowlers],
      SIMPLE,
    );
    /**
     * Reads a Cricketer's points.
     *
     * @param id - The Cricketer's id.
     * @returns Their season points.
     */
    const pointsOf = (id: string) => awards.players.find((stats) => stats.playerId === id)?.points;
    expect([pointsOf("X"), pointsOf("Y"), pointsOf("Q2")]).toEqual([12, 9, 10]);
    expect(awards.mostValuable).toEqual({ playerId: "X", value: 12 });
    // Runs are not doubled: the Orange Cap still counts what was scored.
    expect(awards.orangeCap).toEqual({ playerId: "X", value: 6 });
  });

  it("uses the shared default weights when none are given", () => {
    const awards = computeAwards(tieSeason, tiePlayers);
    const runner = awards.players.find((stats) => stats.playerId === "X");
    expect(runner?.points).toBe(6 * AWARD_WEIGHTS.run * AWARD_WEIGHTS.winningSideMultiplier);
  });

  it("gives nobody an award for an empty season", () => {
    expect(computeAwards([], tiePlayers)).toMatchObject({
      orangeCap: null,
      purpleCap: null,
      mostValuable: null,
      emerging: null,
      squadValue: null,
    });
  });
});

describe("awards consistent with the logs of simulated seasons", () => {
  const home = balancedSide("H", 70);
  const away = balancedSide("A", 66);
  const players: AwardPlayer[] = [home, away].flatMap((side) =>
    [...side.xi, side.impact].map((member, index) => ({
      id: member.id,
      franchiseId: side.franchiseId,
      uncapped: index % 3 === 0,
      pricePaidLakh: 50 + index * 25,
    })),
  );
  const season: SeasonMatch[] = Array.from({ length: 12 }, (_, index) => ({
    stage: "league" as const,
    log: simulateMatch({ home, away, venue: { pitch: "flat" }, seed: index + 1 }),
  }));
  const awards = computeAwards(season, players);

  it("agrees with run and wicket totals counted straight from the deliveries", () => {
    const runs = new Map<string, number>();
    const wickets = new Map<string, number>();
    for (const match of season) {
      for (const event of match.log.events) {
        if (event.type !== "delivery" || event.innings > 2) continue;
        const ball: DeliveryEvent = event;
        runs.set(ball.striker, (runs.get(ball.striker) ?? 0) + ball.batRuns);
        if (ball.wicket && ball.wicket.kind !== "runOut") {
          wickets.set(ball.bowler, (wickets.get(ball.bowler) ?? 0) + 1);
        }
      }
    }
    expect(awards.orangeCap?.value).toBe(Math.max(...runs.values()));
    expect(runs.get(awards.orangeCap?.playerId ?? "")).toBe(awards.orangeCap?.value);
    expect(awards.purpleCap?.value).toBe(Math.max(...wickets.values()));
    expect(wickets.get(awards.purpleCap?.playerId ?? "")).toBe(awards.purpleCap?.value);
  });

  it("picks an Uncapped Cricketer as Emerging and a Squad as the Squad-value winner", () => {
    const emerging = players.find((candidate) => candidate.id === awards.emerging?.playerId);
    expect(emerging?.uncapped).toBe(true);
    expect(["H", "A"]).toContain(awards.squadValue?.franchiseId);
  });

  it("is repeatable", () => {
    expect(computeAwards(season, players)).toEqual(awards);
  });
});
