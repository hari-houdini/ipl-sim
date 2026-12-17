import type { Awards, PlayerAward } from "../match/match-stats.schema";
import { AwardsView, type AwardWinnerView } from "../protocol/protocol.schema";
import type { RosterEntry } from "./awards-view.schema";

/**
 * Turns one Award winner (an id and a number) into what everyone sees: a name, a Franchise and the figures behind it.
 *
 * @param award - The winner and their number, or null when nobody qualified.
 * @param awards - Every Cricketer's season totals.
 * @param roster - Names, Franchises and prices.
 * @returns The winner as shown to everyone, or null.
 */
function winnerView(
  award: PlayerAward | null,
  awards: Awards,
  roster: ReadonlyMap<string, RosterEntry>,
): AwardWinnerView | null {
  const stats = awards.players.find((entry) => entry.playerId === award?.playerId);
  const who = roster.get(award?.playerId ?? "");
  if (!award || !stats || !who) return null;
  return {
    name: who.name,
    franchise: who.franchiseId,
    value: award.value,
    runs: stats.runs,
    wickets: stats.wickets,
    strikeRate: stats.strikeRate,
    economy: stats.economy,
    points: stats.points,
    pricePaidLakh: who.pricePaidLakh,
  };
}

/**
 * Builds the Awards everyone sees from the season's statistics. Ids are swapped for names, and the result is parsed with
 * the view schema, which drops anything it does not list, so nothing hidden can slip through.
 *
 * @param awards - The statistics-based Awards.
 * @param roster - Names, Franchises and prices of the Cricketers.
 * @param champion - The Franchise that won the Final.
 * @returns The Awards as shown to everyone.
 */
export function awardsViewOf(
  awards: Awards,
  roster: readonly RosterEntry[],
  champion: string,
): AwardsView {
  const byId = new Map(roster.map((entry) => [entry.id, entry]));
  return AwardsView.parse({
    champion,
    orangeCap: winnerView(awards.orangeCap, awards, byId),
    purpleCap: winnerView(awards.purpleCap, awards, byId),
    mostValuable: winnerView(awards.mostValuable, awards, byId),
    emerging: winnerView(awards.emerging, awards, byId),
    bestBuy: winnerView(awards.bestBuy, awards, byId),
    squadValue: awards.squadValue && {
      franchise: awards.squadValue.franchiseId,
      value: awards.squadValue.value,
    },
  });
}
