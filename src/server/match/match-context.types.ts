import type { DeliveryEvent, MatchEvent, MatchPlayer, Side } from "./match.types";
import type { Rng } from "./match-rng.engine";

/** One side while the Match is being played: its XI in batting order (changes if the Impact Player comes on). */
export interface PlayingSide {
  /** The XI in batting order. */
  xi: MatchPlayer[];
  /** The Impact Player waiting on the bench. */
  impact: MatchPlayer;
  /** Whether the Impact Player has already come on. */
  impactUsed: boolean;
}

/** Everything that stays fixed for the whole Match while innings are played. */
export interface MatchContext {
  /** Both sides as they stand right now. */
  sides: Record<Side, PlayingSide>;
  /** Each player's form multiplier for this Match. */
  form: Map<string, number>;
  /** How much the pitch helps (positive) or hurts (negative) batters this Match. */
  pitchBias: number;
  /** The seeded random source for the whole Match. */
  rng: Rng;
  /** The log being built, in order. */
  events: MatchEvent[];
}

/** The numbers an innings leaves behind. */
export interface InningsOutcome {
  /** Runs scored, including extras. */
  runs: number;
  /** Wickets lost. */
  wickets: number;
  /** Legal balls bowled. */
  legalBalls: number;
}

/** What one delivery produced. */
export interface DeliveryResult {
  /** The log entry. */
  event: DeliveryEvent;
  /** Runs added to the batting side's total, including extras. */
  runs: number;
  /** Runs off the bat, which decide whether the batters cross. */
  batRuns: number;
  /** Whether the ball counted towards the over. */
  legal: boolean;
}
