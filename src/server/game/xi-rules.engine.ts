import { BOWLING_OPTION_MIN, MAX_OVERSEAS, MIN_BOWLING_OPTIONS } from "../match/match.const";
import type { CricketerView, XiPicks, XiRefusal } from "../protocol/protocol.schema";
import { XI_SIZE } from "../protocol/squad-rules.const";
import { isOverseas } from "../protocol/squad-rules.service";
import type { HiddenRatings } from "./xi-rules.schema";

/**
 * Counts the bowling options in a group of Cricketers (those whose hidden bowling rating is high enough).
 *
 * @param ids - The Cricketers' ids.
 * @param bowlingOf - Looks up a Cricketer's hidden bowling rating (server only).
 * @returns How many are bowling options.
 */
function bowlingOptions(ids: readonly string[], bowlingOf: (id: string) => number): number {
  return ids.filter((id) => bowlingOf(id) >= BOWLING_OPTION_MIN).length;
}

/**
 * Says whether a group of Cricketers keeps to the XI limits: at most four Overseas and at least five bowling options.
 *
 * @param cricketers - The Cricketers.
 * @param bowlingOf - Looks up a Cricketer's hidden bowling rating.
 * @returns The rule broken, or null.
 */
function limitBroken(
  cricketers: readonly CricketerView[],
  bowlingOf: (id: string) => number,
): XiRefusal | null {
  if (cricketers.filter(isOverseas).length > MAX_OVERSEAS) return "xi_overseas";
  if (
    bowlingOptions(
      cricketers.map((cricketer) => cricketer.id),
      bowlingOf,
    ) < MIN_BOWLING_OPTIONS
  )
    return "xi_bowling_options";
  return null;
}

/**
 * Checks a Playing XI and Impact Player against the rules: everyone is in the Squad, nobody twice, at most four
 * Overseas among all twelve, at least five bowling options, the Impact Player is on the bench and could replace
 * someone (any Cricketer except the Wicketkeeper) without losing a bowling option, and two different members of the
 * XI are captain and vice captain.
 *
 * @param squad - The Participant's Squad.
 * @param picks - The XI in batting order, the Impact Player, the captain and the vice captain.
 * @param bowlingOf - Looks up a Cricketer's hidden bowling rating (server only).
 * @returns The rule broken, or null when the XI is legal.
 */
export function checkXi(
  squad: readonly CricketerView[],
  picks: XiPicks,
  bowlingOf: (id: string) => number,
): XiRefusal | null {
  const { xi, impactPlayer, captain, viceCaptain } = picks;
  const byId = new Map(squad.map((cricketer) => [cricketer.id, cricketer]));
  const cricketers = xi.map((id) => byId.get(id));
  if (cricketers.some((cricketer) => cricketer === undefined)) return "xi_not_in_squad";
  const chosen = cricketers as CricketerView[];
  if (new Set(xi).size !== xi.length) return "xi_duplicate";
  const impact = byId.get(impactPlayer);
  if (!impact || xi.includes(impactPlayer)) return "impact_invalid";
  if ([...chosen, impact].filter(isOverseas).length > MAX_OVERSEAS) return "xi_overseas";
  const broken = limitBroken(chosen, bowlingOf);
  if (broken) return broken;
  if (!xi.includes(captain) || !xi.includes(viceCaptain) || captain === viceCaptain)
    return "captain_invalid";
  const canSwap = chosen.some(
    (out) =>
      out.role !== "Wicketkeeper" &&
      limitBroken(
        chosen.map((cricketer) => (cricketer.id === out.id ? impact : cricketer)),
        bowlingOf,
      ) === null,
  );
  return canSwap ? null : "impact_swap";
}

/**
 * Picks a legal Playing XI for someone who ran out of time (and for Bots): the best Cricketers by batting plus bowling,
 * five bowling options first, never more than four Overseas, batting order by batting rating, the best bench
 * Cricketer who can legally be the Impact Player, and the two strongest of the XI as captain and vice captain. It
 * never returns an illegal XI.
 *
 * @param squad - The Participant's Squad.
 * @param ratingsOf - Looks up a Cricketer's hidden batting and bowling ratings (server only).
 * @returns The XI (batting order), Impact Player and armbands, or null when no legal XI exists (for example a Squad with fewer than eleven Cricketers, or too few non-Overseas Cricketers).
 */
export function autoPickXi(
  squad: readonly CricketerView[],
  ratingsOf: (id: string) => HiddenRatings,
): XiPicks | null {
  if (squad.length < XI_SIZE) return null;
  /**
   * How useful a Cricketer is overall.
   *
   * @param cricketer - The Cricketer.
   * @returns Batting plus bowling.
   */
  const value = (cricketer: CricketerView) => {
    const { batting, bowling } = ratingsOf(cricketer.id);
    return batting + bowling;
  };
  /**
   * Looks up a Cricketer's hidden bowling rating.
   *
   * @param id - The Cricketer's id.
   * @returns Their bowling rating.
   */
  const bowlingOf = (id: string) => ratingsOf(id).bowling;
  const chosen: CricketerView[] = [];
  /**
   * Adds a Cricketer unless the Overseas limit would be broken.
   *
   * @param cricketer - The Cricketer.
   */
  const tryAdd = (cricketer: CricketerView) => {
    if (chosen.length >= XI_SIZE || chosen.includes(cricketer)) return;
    if (isOverseas(cricketer) && chosen.filter(isOverseas).length >= MAX_OVERSEAS) return;
    chosen.push(cricketer);
  };
  const byBowling = [...squad].sort((first, second) => bowlingOf(second.id) - bowlingOf(first.id));
  for (const cricketer of byBowling.slice(0, MIN_BOWLING_OPTIONS)) tryAdd(cricketer);
  for (const cricketer of [...squad].sort((first, second) => value(second) - value(first))) {
    tryAdd(cricketer);
  }
  if (chosen.length < XI_SIZE) return null;
  chosen.sort((first, second) => ratingsOf(second.id).batting - ratingsOf(first.id).batting);
  const xi = chosen.map((cricketer) => cricketer.id);
  const bench = squad
    .filter((cricketer) => !xi.includes(cricketer.id))
    .sort((first, second) => value(second) - value(first));
  const [captain = "", viceCaptain = ""] = [...chosen]
    .sort((first, second) => value(second) - value(first))
    .map((cricketer) => cricketer.id);
  for (const candidate of bench) {
    const picks = { xi, impactPlayer: candidate.id, captain, viceCaptain };
    if (checkXi(squad, picks, bowlingOf) === null) return picks;
  }
  return null;
}
