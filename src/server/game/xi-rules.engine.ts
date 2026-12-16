import { BOWLING_OPTION_MIN, MAX_OVERSEAS, MIN_BOWLING_OPTIONS } from "../match/match.const";
import type { CricketerView, XiRefusal } from "../protocol/protocol.schema";
import { XI_SIZE } from "../protocol/squad-rules.const";
import { isOverseas } from "../protocol/squad-rules.service";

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
 * @param members - The Cricketers.
 * @param bowlingOf - Looks up a Cricketer's hidden bowling rating.
 * @returns The rule broken, or null.
 */
function limitBroken(
  members: readonly CricketerView[],
  bowlingOf: (id: string) => number,
): XiRefusal | null {
  if (members.filter(isOverseas).length > MAX_OVERSEAS) return "xi_overseas";
  if (
    bowlingOptions(
      members.map((member) => member.id),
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
  const byId = new Map(squad.map((member) => [member.id, member]));
  const members = xi.map((id) => byId.get(id));
  if (members.some((member) => member === undefined)) return "xi_not_in_squad";
  const chosen = members as CricketerView[];
  if (new Set(xi).size !== xi.length) return "xi_duplicate";
  const impact = byId.get(impactId);
  if (!impact || xi.includes(impactId)) return "impact_invalid";
  const broken = limitBroken(chosen, bowlingOf);
  if (broken) return broken;
  const canSwap = chosen.some(
    (out) =>
      out.role !== "Wicketkeeper" &&
      limitBroken(
        chosen.map((member) => (member.id === out.id ? impact : member)),
        bowlingOf,
      ) === null,
  );
  return canSwap ? null : "impact_swap";
}

/**
 * Picks a legal Playing XI for someone who ran out of time (and for Bots): the best Cricketers by batting plus bowling,
 * five bowling options first, never more than four Overseas, batting order by batting rating, and the best bench
 * Cricketer who can legally swap in as the Impact Player. It does its best when the Squad cannot satisfy every rule.
 *
 * @param squad - The Participant's Squad.
 * @param ratingsOf - Looks up a Cricketer's hidden batting and bowling ratings (server only).
 * @returns The XI (batting order) and Impact Player, or null when the Squad has fewer than eleven Cricketers.
 */
export function autoPickXi(
  squad: readonly CricketerView[],
  ratingsOf: (id: string) => { batting: number; bowling: number },
): { xi: string[]; impactPlayer: string | null } | null {
  if (squad.length < XI_SIZE) return null;
  /**
   * How useful a Cricketer is overall.
   *
   * @param member - The Cricketer.
   * @returns Batting plus bowling.
   */
  const value = (member: CricketerView) => {
    const { batting, bowling } = ratingsOf(member.id);
    return batting + bowling;
  };
  const bowlingOf = (id: string) => ratingsOf(id).bowling;
  const chosen: CricketerView[] = [];
  /**
   * Adds a Cricketer unless the Overseas limit would be broken.
   *
   * @param member - The Cricketer.
   */
  const tryAdd = (member: CricketerView) => {
    if (chosen.length >= XI_SIZE || chosen.includes(member)) return;
    if (isOverseas(member) && chosen.filter(isOverseas).length >= MAX_OVERSEAS) return;
    chosen.push(member);
  };
  const byBowling = [...squad].sort((first, second) => bowlingOf(second.id) - bowlingOf(first.id));
  for (const member of byBowling.slice(0, MIN_BOWLING_OPTIONS)) tryAdd(member);
  for (const member of [...squad].sort((first, second) => value(second) - value(first))) {
    tryAdd(member);
  }
  // Nothing legal was left to add: fill with whoever remains so the XI still has eleven.
  for (const member of squad) {
    if (chosen.length < XI_SIZE && !chosen.includes(member)) chosen.push(member);
  }
  chosen.sort((first, second) => ratingsOf(second.id).batting - ratingsOf(first.id).batting);
  const xi = chosen.map((member) => member.id);
  const bench = squad
    .filter((member) => !xi.includes(member.id))
    .sort((first, second) => value(second) - value(first));
  const impact =
    bench.find((member) => checkXi(squad, xi, member.id, bowlingOf) === null) ?? bench[0];
  return { xi, impactPlayer: impact?.id ?? null };
}
