import type { AwardWeights } from "./match-stats.schema";

/**
 * The one place the Award points formula is defined. A player's points in a Match are
 * `(runs × run + wickets × wicket + fielding actions × fieldingAction) × stage × winningSideMultiplier × armband`.
 * `winningSideMultiplier` applies only when their side won; `armband` is the captain's or vice captain's multiplier, and
 * 1 for everyone else. Best Buy takes `pricePerLakh` off for every lakh paid. These are proposed
 * defaults (see the spec) and may be tuned here without touching any other file.
 */
export const AWARD_WEIGHTS: AwardWeights = {
  run: 1,
  wicket: 25,
  fieldingAction: 10,
  winningSideMultiplier: 1.2,
  captainMultiplier: 2,
  viceCaptainMultiplier: 1.5,
  stage: { league: 1, qualifier: 1.5, eliminator: 1.5, final: 2 },
  pricePerLakh: 0.5,
};
