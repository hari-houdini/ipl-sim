/** Which Franchise a statement is about: the home side (listed first) or the away side (defined by its schema). */
import type { Side } from "./match-stats.schema";

export type { Side };

/** A hidden tendency of a ground, shown to Participants only as a one-line hint. */
export type Pitch = "pace" | "spin" | "flat";

/** The Roles a Cricketer can have (same words as the data pack). */
export type PlayerRole = "Batter" | "Wicketkeeper" | "All-rounder" | "Bowler";

/**
 * One Cricketer as the match engine sees them: a neutral id, their Role, whether they count as Overseas and
 * the hidden ratings (0 to 100). It never carries a name; names are looked up by id outside the engine.
 */
export interface MatchPlayer {
  /** The neutral id from the data pack. */
  id: string;
  /** Their playing category. */
  role: PlayerRole;
  /** Whether they count against the four-Overseas limit. */
  overseas: boolean;
  /** How well they bat, 0 to 100. */
  batting: number;
  /** How well they bowl, 0 to 100. */
  bowling: number;
  /** How well they field, 0 to 100. */
  fielding: number;
  /** How steady their form is, 0 to 100 (higher means less match-to-match swing). */
  consistency: number;
  /** How well they handle pressure, 0 to 100. */
  clutch: number;
}

/** One Franchise's team sheet: the Playing XI in batting order, plus the Impact Player waiting on the bench. */
export interface MatchSide {
  /** Which Franchise this is. */
  franchiseId: string;
  /** The Playing XI in batting order. */
  xi: MatchPlayer[];
  /** The Impact Player waiting on the bench. */
  impact: MatchPlayer;
}

/** Everything the engine needs for one Match. With the same input and seed, the log is always the same. */
export interface MatchInput {
  /** The home side. */
  home: MatchSide;
  /** The away side. */
  away: MatchSide;
  /** The ground: for now only the hidden pitch tendency. */
  venue: { pitch: Pitch };
  /** A whole number from 0 to 4294967295 that makes every random choice repeatable. */
  seed: number;
  /** Optional fixed toss; when left out, the seed decides it. */
  toss?: { winner: Side; decision: "bat" | "field" };
}

/** The toss: who won it and what they chose. */
export interface TossEvent {
  type: "toss";
  winner: Side;
  decision: "bat" | "field";
}

/** The start of an innings. Innings 1 and 2 are the Match; 3 and up are super overs. `target` is set when chasing. */
export interface InningsStartEvent {
  type: "inningsStart";
  innings: number;
  batting: Side;
  superOver: boolean;
  target: number | null;
}

/** An Impact Player coming on for a team-mate, at the start of an over. */
export interface ImpactEvent {
  type: "impact";
  side: Side;
  innings: number;
  over: number;
  playerIn: string;
  playerOut: string;
}

/** How a batter was dismissed. */
export type DismissalKind = "bowled" | "lbw" | "caught" | "stumped" | "runOut";

/** One delivery. `ball` counts the legal balls already bowled in this over (0 to 5). */
export interface DeliveryEvent {
  type: "delivery";
  innings: number;
  over: number;
  ball: number;
  legal: boolean;
  bowler: string;
  striker: string;
  nonStriker: string;
  batRuns: number;
  extra: { kind: "wide" | "noBall"; runs: number } | null;
  wicket: { kind: DismissalKind; playerOut: string; fielder: string | null } | null;
}

/** The end of an innings and why it ended. */
export interface InningsEndEvent {
  type: "inningsEnd";
  innings: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  reason: "overs" | "allOut" | "target";
}

/** One entry of the ball-by-ball log. */
export type MatchEvent =
  TossEvent | InningsStartEvent | ImpactEvent | DeliveryEvent | InningsEndEvent;

/** Who won and by how much. A tied Match is settled by super over, so there is always a winner. */
export interface MatchResult {
  winner: Side;
  margin: { kind: "runs" | "wickets" | "superOver"; value: number };
  superOverRounds: number;
  decidedByCoin: boolean;
}

/** The finished Match: the full ball-by-ball log and the result. Everything else is derived from the log. */
export interface MatchLog {
  events: MatchEvent[];
  result: MatchResult;
}
