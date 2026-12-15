import { BOWLING_OPTION_MIN, MAX_OVERS_PER_BOWLER } from "./match.const";
import type { MatchPlayer } from "./match.types";

/**
 * Says whether a bowling option can be used at all.
 *
 * @param p - The Cricketer.
 * @returns `true` when their bowling rating is high enough to bowl overs.
 */
export function isBowlingOption(p: MatchPlayer): boolean {
  return p.bowling >= BOWLING_OPTION_MIN;
}

/**
 * Says whether the rest of an innings can still be bowled with no bowler bowling two overs running or going over the
 * limit. It adds up what each bowler could still take, where one bowler may take at most half the remaining overs
 * (rounded up), or rounded down for the bowler who bowled last, who cannot bowl next.
 *
 * @param oversLeft - Overs still to bowl, counting the next one.
 * @param xi - The side's current XI.
 * @param bowled - Overs bowled so far per player id.
 * @param last - The id of the bowler of the previous over, if any.
 * @returns `true` when the remaining overs can be covered.
 */
export function canCoverOvers(
  oversLeft: number,
  xi: MatchPlayer[],
  bowled: Map<string, number>,
  last: string | null,
): boolean {
  if (oversLeft <= 0) return true;
  let capacity = 0;
  for (const p of xi.filter(isBowlingOption)) {
    const left = MAX_OVERS_PER_BOWLER - (bowled.get(p.id) ?? 0);
    const limit = p.id === last ? Math.floor(oversLeft / 2) : Math.ceil(oversLeft / 2);
    capacity += Math.max(0, Math.min(left, limit));
  }
  return capacity >= oversLeft;
}

/**
 * Picks who bowls the next over: the best available bowler (with a little form-driven wobble), never the same bowler
 * twice running, never beyond four overs, and never leaving the rest of the innings impossible to bowl.
 *
 * @param xi - The side's current XI.
 * @param bowled - Overs bowled so far per player id.
 * @param last - The id of the bowler of the previous over, if any.
 * @param oversLeft - Overs still to bowl, counting this one.
 * @param score - How good a bowler looks this over (rating with form and noise applied).
 * @returns The chosen bowler.
 * @throws When nobody can bowl, which a legal XI never causes.
 */
export function chooseBowler(
  xi: MatchPlayer[],
  bowled: Map<string, number>,
  last: string | null,
  oversLeft: number,
  score: (p: MatchPlayer) => number,
): MatchPlayer {
  const eligible = xi.filter(
    (p) => isBowlingOption(p) && p.id !== last && (bowled.get(p.id) ?? 0) < MAX_OVERS_PER_BOWLER,
  );
  const scores = new Map(eligible.map((p) => [p.id, score(p)]));
  const ranked = [...eligible].sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
  const workable = ranked.find((p) => {
    const after = new Map(bowled).set(p.id, (bowled.get(p.id) ?? 0) + 1);
    return canCoverOvers(oversLeft - 1, xi, after, p.id);
  });
  const chosen = workable ?? ranked[0];
  if (!chosen) throw new Error("no bowler is available");
  return chosen;
}
