import { BOWLING_OPTION_MIN, MAX_OVERSEAS, MIN_BOWLING_OPTIONS } from "../match/match.const";
import type { CricketerView, XiRefusal } from "../protocol/protocol.schema";
import { XI_SIZE } from "../protocol/squad-rules.const";
import { isOverseas } from "../protocol/squad-rules.service";
import type { HiddenRatings, PickedXi } from "./xi-rules.schema";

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
 * Overseas, at least five bowling options, the Impact Player is on the bench, and the Impact Player could replace
 * someone (any Cricketer except the Wicketkeeper) without breaking the Overseas or bowling limits.
 *
 * @param squad - The Participant's Squad.
 * @param xi - The eleven Cricketer ids, in batting order.
 * @param impactId - The Impact Player's id.
 * @param bowlingOf - Looks up a Cricketer's hidden bowling rating (server only).
 * @returns The rule broken, or null when the XI is legal.
 */
export function checkXi(
  squad: readonly CricketerView[],
  xi: readonly string[],
  impactId: string,
  bowlingOf: (id: string) => number,
): XiRefusal | null {
  const byId = new Map(squad.map((cricketer) => [cricketer.id, cricketer]));
  const cricketers = xi.map((id) => byId.get(id));
  if (cricketers.some((cricketer) => cricketer === undefined)) return "xi_not_in_squad";
  const chosen = cricketers as CricketerView[];
  if (new Set(xi).size !== xi.length) return "xi_duplicate";
  const impact = byId.get(impactId);
  if (!impact || xi.includes(impactId)) return "impact_invalid";
  const broken = limitBroken(chosen, bowlingOf);
  if (broken) return broken;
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
 * five bowling options first, never more than four Overseas, batting order by batting rating, and the best bench
 * Cricketer who can legally swap in as the Impact Player. It never returns an illegal XI.
 *
 * @param squad - The Participant's Squad.
 * @param ratingsOf - Looks up a Cricketer's hidden batting and bowling ratings (server only).
 * @returns The XI (batting order) and Impact Player, or null when no legal XI exists (for example a Squad with fewer than eleven Cricketers, or too few non-Overseas Cricketers).
 */
export function autoPickXi(
  squad: readonly CricketerView[],
  ratingsOf: (id: string) => HiddenRatings,
): PickedXi | null {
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
  const impact = bench.find((cricketer) => checkXi(squad, xi, cricketer.id, bowlingOf) === null);
  return impact ? { xi, impactPlayer: impact.id } : null;
}
