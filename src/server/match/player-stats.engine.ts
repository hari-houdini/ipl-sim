import { AWARD_WEIGHTS } from "./award-weights.const";
import { BALLS_PER_OVER } from "./match.const";
import { STRIKE_RATE_BALLS } from "./match-derived.const";
import type {
  AwardWeights,
  PlayerMatchStats,
  RateTotals,
  Scorecard,
  Side,
  TieBreakOrder,
} from "./match-stats.schema";

/**
 * Runs per hundred balls.
 *
 * @param runs - Runs scored.
 * @param balls - Balls faced.
 * @returns The strike rate, or 0 when no ball was faced.
 */
export function strikeRateOf(runs: number, balls: number): number {
  return balls === 0 ? 0 : (runs * STRIKE_RATE_BALLS) / balls;
}

/**
 * Runs conceded per over.
 *
 * @param runs - Runs conceded.
 * @param legalBalls - Legal balls bowled.
 * @returns The economy, or 0 when no legal ball was bowled.
 */
export function economyOf(runs: number, legalBalls: number): number {
  return legalBalls === 0 ? 0 : (runs * BALLS_PER_OVER) / legalBalls;
}

/**
 * Works out every Cricketer's numbers and Award points for one Match, from its scorecard.
 *
 * @param scorecard - The Match scorecard.
 * @param winner - The side that won the Match; its players' points are multiplied.
 * @param weights - The Award points weights (defaults to the shared ones).
 * @returns One record per Cricketer who batted, bowled or fielded.
 */
export function derivePlayerMatchStats(
  scorecard: Scorecard,
  winner: Side,
  weights: AwardWeights = AWARD_WEIGHTS,
): PlayerMatchStats[] {
  const byPlayer = new Map<string, PlayerMatchStats>();
  /** Finds or starts a Cricketer's record. */
  const record = (playerId: string, side: Side): PlayerMatchStats => {
    let found = byPlayer.get(playerId);
    if (!found) {
      found = {
        playerId,
        side,
        runs: 0,
        ballsFaced: 0,
        wickets: 0,
        runsConceded: 0,
        legalBallsBowled: 0,
        fieldingActions: 0,
        points: 0,
      };
      byPlayer.set(playerId, found);
    }
    return found;
  };
  for (const innings of scorecard.innings) {
    const fielding: Side = innings.batting === "home" ? "away" : "home";
    for (const line of innings.batters) {
      const stats = record(line.playerId, innings.batting);
      stats.runs += line.runs;
      stats.ballsFaced += line.balls;
      if (line.out?.fielderId) record(line.out.fielderId, fielding).fieldingActions += 1;
    }
    for (const line of innings.bowlers) {
      const stats = record(line.playerId, fielding);
      stats.wickets += line.wickets;
      stats.runsConceded += line.runs;
      stats.legalBallsBowled += line.legalBalls;
    }
  }
  for (const stats of byPlayer.values()) {
    const base =
      stats.runs * weights.run +
      stats.wickets * weights.wicket +
      stats.fieldingActions * weights.fieldingAction;
    stats.points = stats.side === winner ? base * weights.winningSideMultiplier : base;
  }
  return [...byPlayer.values()];
}

/**
 * The tie-break shared by every Award and the Man of the Match. Batters are split by the better strike rate first and
 * bowlers by the better (lower) economy first; the other skill comes second, and the lower id last so the order is
 * always the same. A Cricketer who never bowled ranks last on economy.
 *
 * @param first - One Cricketer's totals.
 * @param second - Another Cricketer's totals.
 * @param order - Which skill splits the tie first (default batting).
 * @returns A sort comparison, best first.
 */
export function compareRates(
  first: RateTotals,
  second: RateTotals,
  order: TieBreakOrder = "batting",
): number {
  /** Economy, with Cricketers who never bowled ranked last. */
  const economy = (stats: RateTotals) =>
    stats.legalBallsBowled === 0 ? Infinity : economyOf(stats.runsConceded, stats.legalBallsBowled);
  const byStrikeRate =
    strikeRateOf(second.runs, second.ballsFaced) - strikeRateOf(first.runs, first.ballsFaced);
  const byEconomy = economy(first) - economy(second);
  const [primary, secondary] =
    order === "batting" ? [byStrikeRate, byEconomy] : [byEconomy, byStrikeRate];
  return primary || secondary || first.playerId.localeCompare(second.playerId);
}
