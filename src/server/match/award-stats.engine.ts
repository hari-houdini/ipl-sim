import { AWARD_WEIGHTS } from "./award-weights.const";
import { deriveScorecard } from "./match-derived.engine";
import type {
  AwardPlayer,
  Awards,
  AwardWeights,
  PlayerAward,
  PlayerSeasonStats,
  SeasonMatch,
  TieBreakOrder,
} from "./match-stats.schema";
import {
  compareRates,
  derivePlayerMatchStats,
  economyOf,
  strikeRateOf,
} from "./player-stats.engine";

/**
 * Orders two Cricketers for an Award: the bigger headline number first, then the shared tie-break (see compareRates).
 *
 * @param headline - Gives the number the Award is about.
 * @param order - Which skill splits a tie first (bowling for the Purple Cap, batting otherwise).
 * @returns A sort comparison, best first.
 */
function ranking(headline: (stats: PlayerSeasonStats) => number, order: TieBreakOrder) {
  return (first: PlayerSeasonStats, second: PlayerSeasonStats): number =>
    headline(second) - headline(first) || compareRates(first, second, order);
}

/**
 * Picks the best Cricketer for an Award.
 *
 * @param pool - The Cricketers to choose from.
 * @param headline - The number the Award is about.
 * @param order - Which skill splits a tie first (default batting).
 * @returns The winner and their number, or null when the pool is empty.
 */
function winner(
  pool: PlayerSeasonStats[],
  headline: (stats: PlayerSeasonStats) => number,
  order: TieBreakOrder = "batting",
): PlayerAward | null {
  const [top] = [...pool].sort(ranking(headline, order));
  return top ? { playerId: top.playerId, value: headline(top) } : null;
}

/**
 * Works out every statistics-based Award for a season: Orange Cap, Purple Cap, Most Valuable Cricketer, Emerging
 * Cricketer, Best Buy and the Lobby Squad-value award. Only the Match innings count (super overs do not). Points come
 * from one formula whose weights are in `award-weights.const.ts`.
 *
 * @param matches - Every finished Match of the season with its stage.
 * @param players - Each Cricketer's Franchise, Capped status and Auction price.
 * @param weights - The points weights (defaults to the shared ones; tests pass their own).
 * @returns The winners and every Cricketer's season totals.
 */
export function computeAwards(
  matches: SeasonMatch[],
  players: AwardPlayer[],
  weights: AwardWeights = AWARD_WEIGHTS,
): Awards {
  const totals = new Map<string, PlayerSeasonStats>(
    players.map((player) => [
      player.id,
      {
        playerId: player.id,
        runs: 0,
        ballsFaced: 0,
        wickets: 0,
        runsConceded: 0,
        legalBallsBowled: 0,
        fieldingActions: 0,
        strikeRate: 0,
        economy: 0,
        points: 0,
      },
    ]),
  );
  const info = new Map(players.map((player) => [player.id, player]));
  /**
   * Says how much a Cricketer's armband multiplies their points.
   *
   * @param id - The Cricketer's id.
   * @returns The multiplier; 1 without an armband.
   */
  const armbandOf = (id: string) => {
    const armband = info.get(id)?.armband;
    if (!armband) return 1;
    return armband === "captain" ? weights.captainMultiplier : weights.viceCaptainMultiplier;
  };
  for (const match of matches) {
    const scorecard = deriveScorecard(match.log);
    for (const line of derivePlayerMatchStats(scorecard, match.log.result.winner, weights)) {
      const stats = totals.get(line.playerId);
      if (!stats) continue;
      stats.runs += line.runs;
      stats.ballsFaced += line.ballsFaced;
      stats.wickets += line.wickets;
      stats.runsConceded += line.runsConceded;
      stats.legalBallsBowled += line.legalBallsBowled;
      stats.fieldingActions += line.fieldingActions;
      stats.points += line.points * weights.stage[match.stage] * armbandOf(line.playerId);
    }
  }
  const all = [...totals.values()];
  for (const stats of all) {
    stats.strikeRate = strikeRateOf(stats.runs, stats.ballsFaced);
    stats.economy = economyOf(stats.runsConceded, stats.legalBallsBowled);
  }
  const playedAny = matches.length > 0;
  /** Points above what the Cricketer cost at the Auction. */
  const valueFor = (stats: PlayerSeasonStats): number =>
    stats.points - (info.get(stats.playerId)?.pricePaidLakh ?? 0) * weights.pricePerLakh;

  const squads = new Map<string, number>();
  for (const stats of all) {
    const franchiseId = info.get(stats.playerId)?.franchiseId;
    if (franchiseId !== undefined)
      squads.set(franchiseId, (squads.get(franchiseId) ?? 0) + valueFor(stats));
  }
  const [bestSquad] = [...squads].sort(
    ([firstId, first], [secondId, second]) => second - first || firstId.localeCompare(secondId),
  );
  return {
    players: all,
    orangeCap: playedAny ? winner(all, (stats) => stats.runs) : null,
    purpleCap: playedAny ? winner(all, (stats) => stats.wickets, "bowling") : null,
    mostValuable: playedAny ? winner(all, (stats) => stats.points) : null,
    emerging: playedAny
      ? winner(
          all.filter((stats) => info.get(stats.playerId)?.uncapped),
          (stats) => stats.points,
        )
      : null,
    bestBuy: playedAny ? winner(all, valueFor) : null,
    squadValue: playedAny && bestSquad ? { franchiseId: bestSquad[0], value: bestSquad[1] } : null,
  };
}
