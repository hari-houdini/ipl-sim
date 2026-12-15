import { canCoverOvers, isBowlingOption } from "./bowling-plan.engine";
import { IMPACT_MARGIN, MAX_OVERSEAS, MIN_BOWLING_OPTIONS } from "./match.const";
import type { MatchPlayer } from "./match.types";

/** What the situation looks like when a side may bring on its Impact Player. */
export interface ImpactSituation {
  /** The side's current XI, in batting order. */
  xi: MatchPlayer[];
  /** The Impact Player waiting on the bench. */
  impact: MatchPlayer;
  /** Ids of players who may be replaced right now (not at the crease and, when fielding, not yet bowled). */
  replaceable: Set<string>;
  /** When the side is fielding, the bowling state needed to be sure the innings can still be bowled. */
  fielding: { oversLeft: number; bowled: Map<string, number>; last: string | null } | null;
}

/**
 * How useful a Cricketer is overall: batting plus bowling.
 *
 * @param p - The Cricketer.
 * @returns A single number for comparing them.
 */
function value(p: MatchPlayer): number {
  return p.batting + p.bowling;
}

/**
 * Decides whether the Impact Player comes on now and for whom. The simple situation rule: swap for the least useful
 * player who may be replaced, but only if the Impact Player is clearly better, the XI stays within four Overseas, keeps
 * five bowling options, and (when fielding) the innings can still be bowled.
 *
 * @param s - The situation.
 * @returns The player to replace, or null when no swap should happen.
 */
export function pickImpactSwap(s: ImpactSituation): MatchPlayer | null {
  const candidates = s.xi
    .filter((p) => s.replaceable.has(p.id))
    .sort((a, b) => value(a) - value(b));
  for (const out of candidates) {
    if (value(s.impact) < value(out) + IMPACT_MARGIN) return null;
    const next = s.xi.map((p) => (p.id === out.id ? s.impact : p));
    if (next.filter((p) => p.overseas).length > MAX_OVERSEAS) continue;
    if (next.filter(isBowlingOption).length < MIN_BOWLING_OPTIONS) continue;
    if (
      s.fielding &&
      !canCoverOvers(s.fielding.oversLeft, next, s.fielding.bowled, s.fielding.last)
    )
      continue;
    return out;
  }
  return null;
}
