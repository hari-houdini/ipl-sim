import { DEATH_FROM_OVER, EDGE_SENSITIVITY, POWERPLAY_OVERS } from "./match.const";
import type { DismissalKind } from "./match.types";

/** What can happen to a legal ball off the bat. */
export type BallOutcome = "dot" | "one" | "two" | "three" | "four" | "six" | "wicket";

/** The runs each non-wicket outcome scores off the bat. */
export const OUTCOME_RUNS: Record<Exclude<BallOutcome, "wicket">, number> = {
  dot: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  six: 6,
};

/** What shapes the odds of one ball. */
export interface BallContext {
  /** Batter strength minus bowler strength, plus pitch and home effects (about -0.85 to 0.85). */
  edge: number;
  /** The over, counting from 0. */
  over: number;
  /** How hard the chase is: 0 or less when easy, up to 0.8 when the required rate is steep. */
  pressure: number;
  /** How much better or worse than average the fielding side is at fielding (about -0.6 to 0.4). */
  fielding: number;
}

/** The odds of each result of a ball between two evenly matched players, before any situation changes them (they need not add up to one). */
const BASE: Record<BallOutcome, number> = {
  dot: 0.35,
  one: 0.34,
  two: 0.08,
  three: 0.005,
  four: 0.115,
  six: 0.065,
  wicket: 0.045,
};

/**
 * Works out how likely each result of one ball is. A stronger batter or an easier pitch means more runs and fewer
 * wickets; the opening overs and the last few overs are livelier, and a steep chase makes batters take more risks.
 *
 * @param c - The situation.
 * @returns A weight per outcome (not yet scaled to add up to one).
 */
export function outcomeWeights(c: BallContext): Record<BallOutcome, number> {
  const e = c.edge * EDGE_SENSITIVITY;
  const death = c.over >= DEATH_FROM_OVER;
  const powerplay = c.over < POWERPLAY_OVERS;
  const boundary = (powerplay ? 1.1 : death ? 1.35 : 0.9) * (1 + 0.5 * Math.max(c.pressure, 0));
  const wicket = (death ? 1.3 : powerplay ? 1 : 0.95) * (1 + 0.4 * Math.max(c.pressure, 0));
  return {
    dot: BASE.dot * Math.exp(-1.2 * e),
    one: BASE.one * Math.exp(0.5 * e),
    two: BASE.two * Math.exp(0.8 * e),
    three: BASE.three,
    four: BASE.four * Math.exp(2 * e) * boundary,
    six: BASE.six * Math.exp(2.4 * e) * boundary,
    wicket: BASE.wicket * Math.exp(-2.2 * e) * wicket * (1 + 0.3 * c.fielding),
  };
}

/**
 * Works out how likely each way of getting out is.
 *
 * @param hasKeeper - Whether the fielding side has a Wicketkeeper (stumpings need one).
 * @returns A weight per way of being dismissed.
 */
export function dismissalWeights(hasKeeper: boolean): Record<DismissalKind, number> {
  return {
    bowled: 0.2,
    lbw: 0.13,
    caught: hasKeeper ? 0.52 : 0.57,
    stumped: hasKeeper ? 0.05 : 0,
    runOut: 0.1,
  };
}
