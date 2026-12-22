// Server-only. The shapes of everything derived from a Match log (scorecards, result cards, Award statistics).
import { z } from "zod";
import type { MatchLog } from "./match.types";

/** Which Franchise a statement is about: the home side or the away side. */
export const SideSchema = z.enum(["home", "away"]);
/** Which Franchise a statement is about. */
export type Side = z.infer<typeof SideSchema>;

/** How a batter was dismissed (same words as the log). */
export const DismissalKindSchema = z.enum(["bowled", "lbw", "caught", "stumped", "runOut"]);

/** One batter's line on a scorecard. `out` is null while they are not out. */
export const BattingLineSchema = z.object({
  playerId: z.string(),
  runs: z.number().int(),
  balls: z.number().int(),
  fours: z.number().int(),
  sixes: z.number().int(),
  /** Runs per hundred balls; 0 when no ball was faced. */
  strikeRate: z.number(),
  out: z
    .object({
      kind: DismissalKindSchema,
      bowlerId: z.string().nullable(),
      fielderId: z.string().nullable(),
    })
    .nullable(),
});
/** One batter's line on a scorecard. */
export type BattingLine = z.infer<typeof BattingLineSchema>;

/** One bowler's line on a scorecard. */
export const BowlingLineSchema = z.object({
  playerId: z.string(),
  legalBalls: z.number().int(),
  runs: z.number().int(),
  wickets: z.number().int(),
  /** Runs conceded per over; 0 when no legal ball was bowled. */
  economy: z.number(),
});
/** One bowler's line on a scorecard. */
export type BowlingLine = z.infer<typeof BowlingLineSchema>;

/** One wicket falling: the team score at that moment. */
export const FallOfWicketSchema = z.object({
  wicket: z.number().int(),
  runs: z.number().int(),
  playerId: z.string(),
});
/** One wicket falling. */
export type FallOfWicket = z.infer<typeof FallOfWicketSchema>;

/** One over of an innings: what it added, and the team score when it ended. */
export const OverLineSchema = z.object({
  /** The over's number, counting from 1. */
  over: z.number().int(),
  /** Runs scored in this over, extras included. */
  runs: z.number().int(),
  /** Wickets that fell in this over. */
  wickets: z.number().int(),
  /** The innings total when the over ended. */
  teamRuns: z.number().int(),
  /** The wickets down when the over ended. */
  teamWickets: z.number().int(),
});
/** One over of an innings. */
export type OverLine = z.infer<typeof OverLineSchema>;

/** One innings of a scorecard. */
export const InningsCardSchema = z.object({
  innings: z.number().int(),
  batting: SideSchema,
  runs: z.number().int(),
  wickets: z.number().int(),
  legalBalls: z.number().int(),
  extras: z.object({ wides: z.number().int(), noBalls: z.number().int() }),
  batters: z.array(BattingLineSchema),
  bowlers: z.array(BowlingLineSchema),
  fallOfWickets: z.array(FallOfWicketSchema),
  overs: z.array(OverLineSchema),
});
/** One innings of a scorecard. */
export type InningsCard = z.infer<typeof InningsCardSchema>;

/** One Cricketer's numbers in one Match, with their Award points. */
export const PlayerMatchStatsSchema = z.object({
  playerId: z.string(),
  side: SideSchema,
  runs: z.number().int(),
  ballsFaced: z.number().int(),
  wickets: z.number().int(),
  runsConceded: z.number().int(),
  legalBallsBowled: z.number().int(),
  fieldingActions: z.number().int(),
  /** Award points for this Match, before the stage of the season is applied. */
  points: z.number(),
});
/** One Cricketer's numbers in one Match. */
export type PlayerMatchStats = z.infer<typeof PlayerMatchStatsSchema>;

/** The full scorecard of a Match: its two innings (super overs are not part of it). */
export const ScorecardSchema = z.object({ innings: z.array(InningsCardSchema) });
/** The full scorecard of a Match. */
export type Scorecard = z.infer<typeof ScorecardSchema>;

/** The headline of a finished Match shown on a result card. */
export const ResultCardSchema = z.object({
  toss: z.object({ winner: SideSchema, decision: z.enum(["bat", "field"]) }),
  innings: z.array(
    z.object({
      batting: SideSchema,
      runs: z.number().int(),
      wickets: z.number().int(),
      legalBalls: z.number().int(),
    }),
  ),
  winner: SideSchema,
  margin: z.object({ kind: z.enum(["runs", "wickets", "superOver"]), value: z.number().int() }),
  superOverRounds: z.number().int(),
  decidedByCoin: z.boolean(),
  manOfTheMatch: z.string(),
});
/** The headline of a finished Match. */
export type ResultCard = z.infer<typeof ResultCardSchema>;

/** One entry of the condensed event list shown for an Eliminators match. */
export const CondensedEventSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("milestone"),
    innings: z.number().int(),
    over: z.number().int(),
    playerId: z.string(),
    runs: z.number().int(),
    balls: z.number().int(),
  }),
  z.object({
    kind: z.literal("wicket"),
    innings: z.number().int(),
    over: z.number().int(),
    playerId: z.string(),
    dismissal: DismissalKindSchema,
    bowlerId: z.string().nullable(),
    teamRuns: z.number().int(),
    teamWickets: z.number().int(),
  }),
  z.object({
    kind: z.literal("overSummary"),
    innings: z.number().int(),
    over: z.number().int(),
    runs: z.number().int(),
    wickets: z.number().int(),
    teamRuns: z.number().int(),
    teamWickets: z.number().int(),
  }),
  z.object({
    kind: z.literal("result"),
    winner: SideSchema,
    margin: z.object({ kind: z.enum(["runs", "wickets", "superOver"]), value: z.number().int() }),
    manOfTheMatch: z.string(),
  }),
]);
/** One entry of the condensed event list. */
export type CondensedEvent = z.infer<typeof CondensedEventSchema>;

/** A stage of the season; later stages count for more in the Award points. */
export const StageSchema = z.enum(["league", "qualifier", "eliminator", "final"]);
/** A stage of the season. */
export type Stage = z.infer<typeof StageSchema>;

/** How much each kind of contribution is worth in Award points. The defaults live in one place: award-weights.const.ts. */
export const AwardWeightsSchema = z.object({
  /** Points per run scored. */
  run: z.number(),
  /** Points per wicket taken (run-outs do not count for the bowler). */
  wicket: z.number(),
  /** Points per catch, stumping or run-out taken in the field. */
  fieldingAction: z.number(),
  /** Multiplier on a player's points in a Match their side won (the match-winning contribution). */
  winningSideMultiplier: z.number(),
  /** Multiplier on the captain's points. */
  captainMultiplier: z.number(),
  /** Multiplier on the vice captain's points. */
  viceCaptainMultiplier: z.number(),
  /** Multiplier on a player's points by stage of the season. */
  stage: z.object({
    league: z.number(),
    qualifier: z.number(),
    eliminator: z.number(),
    final: z.number(),
  }),
  /** Points taken off for every lakh of rupees paid at the Auction (used by Best Buy and the Squad-value award). */
  pricePerLakh: z.number(),
});
/** The weights of the Award points formula. */
export type AwardWeights = z.infer<typeof AwardWeightsSchema>;

/** What the Awards need to know about one Cricketer besides the Match logs. */
export const AwardPlayerSchema = z.object({
  id: z.string(),
  franchiseId: z.string(),
  uncapped: z.boolean(),
  /** What the Franchise paid at the Auction, in lakh of rupees. */
  pricePaidLakh: z.number(),
  /** The armband they wore in their Playing XI, if any. */
  armband: z.enum(["captain", "viceCaptain"]).optional(),
});
/** What the Awards need to know about one Cricketer. */
export type AwardPlayer = z.infer<typeof AwardPlayerSchema>;

/**
 * One finished Match of the season. The log is held as-is (not re-checked) because the engine made it; see ADR 0009.
 */
export const SeasonMatchSchema = z.object({
  stage: StageSchema,
  log: z.custom<MatchLog>(),
});
/** One finished Match of the season. */
export type SeasonMatch = z.infer<typeof SeasonMatchSchema>;

/** A Cricketer's totals across the season, with their Award points. */
export const PlayerSeasonStatsSchema = z.object({
  playerId: z.string(),
  runs: z.number().int(),
  ballsFaced: z.number().int(),
  wickets: z.number().int(),
  runsConceded: z.number().int(),
  legalBallsBowled: z.number().int(),
  fieldingActions: z.number().int(),
  strikeRate: z.number(),
  economy: z.number(),
  /** Award points under the weights used. */
  points: z.number(),
});
/** A Cricketer's totals across the season. */
export type PlayerSeasonStats = z.infer<typeof PlayerSeasonStatsSchema>;

/** The winner of an individual Award and the number that won it. */
export const PlayerAwardSchema = z.object({ playerId: z.string(), value: z.number() });
/** The winner of an individual Award. */
export type PlayerAward = z.infer<typeof PlayerAwardSchema>;

/** Every Award that comes from statistics. A winner is null when nobody qualifies (for example no matches). */
export const AwardsSchema = z.object({
  players: z.array(PlayerSeasonStatsSchema),
  orangeCap: PlayerAwardSchema.nullable(),
  purpleCap: PlayerAwardSchema.nullable(),
  mostValuable: PlayerAwardSchema.nullable(),
  emerging: PlayerAwardSchema.nullable(),
  bestBuy: PlayerAwardSchema.nullable(),
  squadValue: z.object({ franchiseId: z.string(), value: z.number() }).nullable(),
});
/** Every Award that comes from statistics. */
export type Awards = z.infer<typeof AwardsSchema>;

/** A condensed event waiting to be chosen: how interesting it is and where it sits in the Match. */
export const CandidateSchema = z.object({
  event: CondensedEventSchema,
  priority: z.number(),
  position: z.number().int(),
});
/** A condensed event waiting to be chosen. */
export type Candidate = z.infer<typeof CandidateSchema>;

/** The candidates for a condensed event list, split by kind so each kind can be limited separately. */
export const CandidatePoolSchema = z.object({
  milestones: z.array(CandidateSchema),
  wickets: z.array(CandidateSchema),
  overs: z.array(CandidateSchema),
});
/** The candidates for a condensed event list. */
export type CandidatePool = z.infer<typeof CandidatePoolSchema>;

/** Which skill a tie is split by first: batters by strike rate, bowlers by economy. */
export const TieBreakOrderSchema = z.enum(["batting", "bowling"]);
/** Which skill a tie is split by first. */
export type TieBreakOrder = z.infer<typeof TieBreakOrderSchema>;

/** The totals a tie-break needs, shared by one Match's stats and a season's stats. */
export const RateTotalsSchema = PlayerMatchStatsSchema.pick({
  playerId: true,
  runs: true,
  ballsFaced: true,
  runsConceded: true,
  legalBallsBowled: true,
});
/** The totals a tie-break needs. */
export type RateTotals = z.infer<typeof RateTotalsSchema>;
