// Server-only. The browser imports the inferred TYPES with `import type`, never this runtime.
import { z } from "zod";
import { LobbyCode } from "../game/room-command.schema";
import {
  BattingLineSchema,
  BowlingLineSchema,
  DismissalKindSchema,
  FallOfWicketSchema,
  InningsCardSchema,
  ResultCardSchema,
} from "../match/match-stats.schema";
import { MAX_PARTICIPANTS, NAME_MAX } from "./lobby-limits.const";
import { PHASES, TIMINGS } from "./phase-flow.const";
import { XI_SIZE } from "./squad-rules.const";

/** The protocol's version number. Bump it when the message shapes change in a way old clients cannot read. */
export const PROTOCOL_VERSION = 1;

/** The stages of a Lobby, in order. Only the Admin can move to the next one. */
export const Phase = z.enum(PHASES);
/** How long Deadlines last: Standard, or Relaxed (every Deadline doubled). Chosen by the Admin when the Lobby is created. */
export const Timing = z.enum(TIMINGS);
/** A Franchise's short code, 2 to 4 capital letters such as MI. */
export const FranchiseCode = z.string().regex(/^[A-Z]{2,4}$/);
/** A Participant's identifier: a short non-empty string. */
export const ParticipantId = z.string().min(1).max(32);
/** A display name: 1 to 24 characters after trimming spaces. */
const Name = z.string().trim().min(1).max(NAME_MAX);

/** A Participant's choices for the Playing XI: eleven Cricketer ids in batting order, the Impact Player, and who is captain and vice captain. */
export const XiPicks = z.object({
  xi: z.array(z.string().min(1)).length(XI_SIZE),
  impactPlayer: z.string().min(1),
  captain: z.string().min(1),
  viceCaptain: z.string().min(1),
});

/** Everything a person can ask the game to do. Each message has a `type` field that says which kind it is (a discriminated union), and the server checks the shape before acting. */
export const Command = z.discriminatedUnion("type", [
  z.object({ type: z.literal("join"), name: Name }),
  z.object({ type: z.literal("lock"), franchise: FranchiseCode }),
  z.object({ type: z.literal("unlock") }),
  z.object({
    type: z.literal("bid"),
    lot: z.number().int().nonnegative(),
    amountLakh: z.number().int().positive(),
  }),
  XiPicks.extend({ type: z.literal("setXI") }),
  z.object({ type: z.literal("voteSkip") }),
  z.object({ type: z.literal("advance") }),
  z.object({ type: z.literal("leave") }),
  z.object({ type: z.literal("remove"), id: ParticipantId }),
]);

/** One Franchise as shown to people: its short code and its full name. Names and codes only, never logos (CONTEXT.md). */
export const FranchiseInfo = z.object({ code: FranchiseCode, name: z.string().min(1) });

/** The four playing categories of a Cricketer. */
export const CricketerRole = z.enum(["Batter", "Wicketkeeper", "All-rounder", "Bowler"]);

/** The only facts about a Cricketer that anyone sees: name, Role, country, capped status, Base Price and one overall rating. The finer attributes never leave the server (ADR 0002). */
export const CricketerView = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: CricketerRole,
  country: z.string().min(1),
  capped: z.boolean(),
  basePriceLakh: z.number().int().positive(),
  overall: z.number().int().min(1).max(100),
});

/** Which group of the Auction a Lot belongs to: the Marquee, Capped and Uncapped Sets in order, then the accelerated round for Cricketers nobody bought. */
export const AuctionSet = z.enum(["Marquee", "Capped", "Uncapped", "Accelerated round"]);

/** A Lot still to come: only the permitted facts about the Cricketer, and which Set they are in. */
export const UpcomingLot = z.object({ cricketer: CricketerView, set: AuctionSet });

/** One Cricketer in a Squad: who, the price paid in lakh, and whether the server auto-filled them at the end of the Auction. */
export const SquadEntry = z.object({
  cricketer: CricketerView,
  priceLakh: z.number().int().positive(),
  autoFilled: z.boolean(),
});

/** The rules that can refuse a bid because of the bidder's own Squad or Purse. */
export const BidRefusal = z.enum([
  "squad_full",
  "role_full",
  "overseas_full",
  "not_enough_purse",
  "purse_reserve",
  "squad_minimums",
]);

/** The rules that can refuse a Playing XI: someone not in the Squad, the same Cricketer twice, too many Overseas, too few bowling options, an Impact Player who is not on the bench, one who could never swap in without breaking a rule, or armbands not worn by two different members of the XI. */
export const XiRefusal = z.enum([
  "xi_not_in_squad",
  "xi_duplicate",
  "xi_overseas",
  "xi_bowling_options",
  "impact_invalid",
  "impact_swap",
  "captain_invalid",
]);

/** Your own Playing XI: your picks and whether they are Locked. Others only see that you have Locked. */
export const YourXi = XiPicks.extend({ locked: z.boolean() });

/** How a batter was dismissed, with the bowler's and fielder's names (null when no bowler or fielder was involved). */
export const DismissalView = z.object({
  kind: DismissalKindSchema,
  bowler: z.string().nullable(),
  fielder: z.string().nullable(),
});

/** One batter's line on a scorecard, by name (never by id), with who got them out. */
const BattingLineView = BattingLineSchema.omit({ playerId: true, out: true }).extend({
  name: z.string().min(1),
  out: DismissalView.nullable(),
});

/** One bowler's line on a scorecard, by name. */
const BowlingLineView = BowlingLineSchema.omit({ playerId: true }).extend({
  name: z.string().min(1),
});

/** One wicket falling, with the batter's name. */
const FallOfWicketView = FallOfWicketSchema.omit({ playerId: true }).extend({
  name: z.string().min(1),
});

/** The full scorecard of a finished match as everyone sees it: figures and names only, never the hidden ratings. */
export const ScorecardView = z.object({
  innings: z.array(
    InningsCardSchema.omit({ batters: true, bowlers: true, fallOfWickets: true }).extend({
      batters: z.array(BattingLineView),
      bowlers: z.array(BowlingLineView),
      fallOfWickets: z.array(FallOfWicketView),
    }),
  ),
});

/** One finished league match as everyone sees it: who played where, the pitch hint and the result card with the Man of the Match's name. */
export const LeagueMatchView = ResultCardSchema.omit({ manOfTheMatch: true }).extend({
  number: z.number().int().positive(),
  home: FranchiseCode,
  away: FranchiseCode,
  venue: z.string().min(1),
  pitchHint: z.string().min(1),
  manOfTheMatch: z.string().min(1),
  scorecard: ScorecardView,
});

/** One line of the League table: matches played, won and lost, points, Net Run Rate and the last five results (W or L, oldest first). */
export const StandingRow = z.object({
  code: FranchiseCode,
  played: z.number().int().nonnegative(),
  won: z.number().int().nonnegative(),
  lost: z.number().int().nonnegative(),
  points: z.number().int().nonnegative(),
  nrr: z.number(),
  form: z.array(z.enum(["W", "L"])),
});

/** The League Phase so far: how many matches there will be and the ones revealed to everyone, in order. */
export const LeagueView = z.object({
  matchesTotal: z.number().int().positive(),
  revealed: z.array(LeagueMatchView),
  /** Who has voted to skip to the final table (a majority of the humans present skips it for everyone). */
  skipVotes: z.array(ParticipantId),
});

/** The four matches of the Eliminators, in the order they are played. */
export const EliminatorStage = z.enum(["qualifier-1", "eliminator", "qualifier-2", "final"]);

/** How a match was won: by how much, in runs, wickets or a super over. */
const MarginView = z.object({
  kind: z.enum(["runs", "wickets", "superOver"]),
  value: z.number().int(),
});

/** Who won an Eliminators match and by how much. */
export const EliminatorResult = z.object({ winner: FranchiseCode, margin: MarginView });

/** One condensed event of an Eliminators match as everyone sees it: names and Franchise codes, never ids or ratings. */
export const EliminatorEventView = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("milestone"),
    innings: z.number().int(),
    over: z.number().int(),
    team: FranchiseCode,
    name: z.string().min(1),
    runs: z.number().int(),
    balls: z.number().int(),
  }),
  z.object({
    kind: z.literal("wicket"),
    innings: z.number().int(),
    over: z.number().int(),
    team: FranchiseCode,
    name: z.string().min(1),
    dismissal: DismissalKindSchema,
    bowler: z.string().nullable(),
    teamRuns: z.number().int(),
    teamWickets: z.number().int(),
  }),
  z.object({
    kind: z.literal("overSummary"),
    innings: z.number().int(),
    over: z.number().int(),
    team: FranchiseCode,
    runs: z.number().int(),
    wickets: z.number().int(),
    teamRuns: z.number().int(),
    teamWickets: z.number().int(),
  }),
  z.object({
    kind: z.literal("result"),
    winner: FranchiseCode,
    margin: MarginView,
    manOfTheMatch: z.string().min(1),
  }),
]);

/** One Eliminators match so far: who plays, the events shown to everyone, the result once it is over and who has voted to skip it. */
export const EliminatorMatchView = z.object({
  number: z.number().int().min(1).max(4),
  stage: EliminatorStage,
  home: FranchiseCode,
  away: FranchiseCode,
  events: z.array(EliminatorEventView),
  /** Null while the match is live. */
  result: EliminatorResult.nullable(),
  /** Who has voted to skip this match (it is skipped when every human Participant in it has voted). */
  skipVotes: z.array(ParticipantId),
});

/** The Eliminators so far: the matches started, in order. */
export const EliminatorsView = z.object({ matches: z.array(EliminatorMatchView) });

/** One Cricketer Award as everyone sees it: who won it, for which Franchise, the number that won it and the figures behind it. */
export const AwardWinnerView = z.object({
  name: z.string().min(1),
  franchise: FranchiseCode,
  /** The number the Award is about (runs for the Orange Cap, wickets for the Purple Cap, points or value for the rest). */
  value: z.number(),
  runs: z.number().int().nonnegative(),
  wickets: z.number().int().nonnegative(),
  strikeRate: z.number(),
  economy: z.number(),
  /** Award points under the published formula. */
  points: z.number(),
  /** What the Franchise paid for them at the Auction, in lakh. */
  pricePaidLakh: z.number().int().nonnegative(),
});

/** Every Award of the season, the same for everyone. A Cricketer Award is null when nobody qualifies. */
export const AwardsView = z.object({
  champion: FranchiseCode,
  orangeCap: AwardWinnerView.nullable(),
  purpleCap: AwardWinnerView.nullable(),
  mostValuable: AwardWinnerView.nullable(),
  emerging: AwardWinnerView.nullable(),
  bestBuy: AwardWinnerView.nullable(),
  /** The Franchise whose Squad gave the most value for its Purse, and that value. */
  squadValue: z.object({ franchise: FranchiseCode, value: z.number() }).nullable(),
});

/** How a Squad stands against the rules: how many of each Role, how many Overseas and Uncapped Indian Cricketers, and the total. */
export const SquadTally = z.object({
  roles: z.record(CricketerRole, z.number().int().nonnegative()),
  overseas: z.number().int().nonnegative(),
  uncappedIndian: z.number().int().nonnegative(),
  size: z.number().int().nonnegative(),
});

/** The Lot on the block: who it is, when bidding opens and closes (on the server's clock), the top bid and who leads, and the price the next bid must be. */
export const AuctionLotView = z.object({
  lot: z.number().int().positive(),
  cricketer: CricketerView,
  opensAt: z.number(),
  endsAt: z.number(),
  currentBidLakh: z.number().int().positive().nullable(),
  leaderId: ParticipantId.nullable(),
  nextBidLakh: z.number().int().positive(),
  /** Which Set the Lot belongs to. */
  set: AuctionSet,
});

/** How the last Lot ended: which Cricketer, who bought them and for how much (both null when it went unsold). */
export const LotResult = z.object({
  lot: z.number().int().positive(),
  cricketerName: z.string().min(1),
  /** Their permitted facts, so everyone can add them to the winner's Squad. */
  cricketer: CricketerView,
  winnerId: ParticipantId.nullable(),
  amountLakh: z.number().int().positive().nullable(),
});

/** The Auction as everyone sees it: the Lot on the block (null between Lots or when finished), how many Lots are done, how many there are, and whether it is over. */
export const AuctionView = z.object({
  lot: AuctionLotView.nullable(),
  lotsDone: z.number().int().nonnegative(),
  lotsTotal: z.number().int().nonnegative(),
  finished: z.boolean(),
  /** How the last Lot ended, or null before any has. */
  lastResult: LotResult.nullable(),
  /** The next few Lots in order (read only). */
  upcoming: z.array(UpcomingLot),
});

/** What everyone may see about one Participant: name, Franchise, whether they have Locked, and whether they are the Admin. */
export const ParticipantView = z.object({
  id: ParticipantId,
  name: Name,
  franchise: FranchiseCode.nullable(),
  locked: z.boolean(),
  isAdmin: z.boolean(),
  /** What is left of their Purse, in lakh. */
  purseLakh: z.number().int().nonnegative(),
  /** The Cricketers in their Squad, with what each cost. */
  squad: z.array(SquadEntry),
  /** True once they have Locked their Playing XI (the XI itself stays private). */
  xiLocked: z.boolean(),
  /** True once a Bot has taken over this Participant's place (they left, or were away longer than the grace period). */
  isBot: z.boolean(),
});

/** A full picture of the Lobby for one viewer at one moment, tagged with its sequence number. It holds only what that viewer may see (a view model). */
export const Snapshot = z.object({
  v: z.literal(PROTOCOL_VERSION),
  seq: z.number().int().nonnegative(),
  code: LobbyCode,
  timing: Timing,
  capacity: z.literal(MAX_PARTICIPANTS),
  /** When this stage's Deadline falls on the server's clock, or null when the stage has none. */
  deadlineAt: z.number().nullable(),
  /** What the server's clock said when it made this snapshot, so screens can count down without trusting their own clock. */
  serverNow: z.number(),
  /** Your own public id, or null when you are not in the Lobby (for example before you join). */
  you: ParticipantId.nullable(),
  phase: Phase,
  /** The Auction, or null before it starts. */
  auction: AuctionView.nullable(),
  participants: z.array(ParticipantView),
  /** Your own Playing XI, or null before you have chosen one. */
  yourXi: YourXi.nullable(),
  /** The League Phase so far, or null before it starts. */
  league: LeagueView.nullable(),
  /** The Eliminators so far, or null before they start. */
  eliminators: EliminatorsView.nullable(),
  /** The Awards, or null before the Admin moves the Lobby to them. */
  awards: AwardsView.nullable(),
});

/** Fields every Delta carries: its sequence number and the time it happened. */
const DeltaBase = z.object({ seq: z.number().int().positive(), at: z.number() });

/** A Lot opened: the Cricketer on the block and when bidding opens and closes. */
const LotOpenedDelta = DeltaBase.extend({
  type: z.literal("lotOpened"),
  lot: AuctionLotView,
  upcoming: z.array(UpcomingLot),
});
/** A bid landed: who, how much, the price the next bid must be, and the new closing time. */
const BidDelta = DeltaBase.extend({
  type: z.literal("bid"),
  lot: z.number().int().positive(),
  bidderId: ParticipantId,
  amountLakh: z.number().int().positive(),
  nextBidLakh: z.number().int().positive(),
  endsAt: z.number(),
});
/** A Lot closed: sold to the last bidder, or unsold. */
const LotClosedDelta = DeltaBase.extend({ type: z.literal("lotClosed"), ...LotResult.shape });
/** The server added a Cricketer to a short Squad at the end of the Auction, at their Base Price (or what was left of the Purse). */
const AutoFilledDelta = DeltaBase.extend({
  type: z.literal("autoFilled"),
  participantId: ParticipantId,
  cricketer: CricketerView,
  priceLakh: z.number().int().positive(),
});
/** Someone Locked their Playing XI; `auto` is true when the server picked it because the Deadline passed (the XI itself stays private). */
const XiLockedDelta = DeltaBase.extend({
  type: z.literal("xiLocked"),
  id: ParticipantId,
  auto: z.boolean(),
});
/** Someone Unlocked their Playing XI. */
const XiUnlockedDelta = DeltaBase.extend({ type: z.literal("xiUnlocked"), id: ParticipantId });
/** Someone voted to skip to the final League table. */
const SkipVotedDelta = DeltaBase.extend({ type: z.literal("skipVoted"), id: ParticipantId });
/** A league match was revealed to everyone, in match order. */
const MatchRevealedDelta = DeltaBase.extend({
  type: z.literal("matchRevealed"),
  match: LeagueMatchView,
});

/** An Eliminators match started. */
const EliminatorStartedDelta = DeltaBase.extend({
  type: z.literal("eliminatorStarted"),
  number: EliminatorMatchView.shape.number,
  stage: EliminatorStage,
  home: FranchiseCode,
  away: FranchiseCode,
});
/** The next condensed event of the Eliminators match that is under way. */
const EliminatorEventDelta = DeltaBase.extend({
  type: z.literal("eliminatorEvent"),
  number: EliminatorMatchView.shape.number,
  event: EliminatorEventView,
});
/** An Eliminators match is over; `silent` means it was resolved without being shown. */
const EliminatorEndedDelta = DeltaBase.extend({
  type: z.literal("eliminatorEnded"),
  number: EliminatorMatchView.shape.number,
  result: EliminatorResult,
  silent: z.boolean(),
});
/** Someone voted to skip the Eliminators match that is under way. */
const EliminatorSkipVotedDelta = DeltaBase.extend({
  type: z.literal("eliminatorSkipVoted"),
  number: EliminatorMatchView.shape.number,
  id: ParticipantId,
});

/** What the Eliminators do to the Lobby: the four kinds of change, without their number and time. */
export const EliminatorChange = z.discriminatedUnion("type", [
  EliminatorStartedDelta.omit({ seq: true, at: true }),
  EliminatorEventDelta.omit({ seq: true, at: true }),
  EliminatorEndedDelta.omit({ seq: true, at: true }),
  EliminatorSkipVotedDelta.omit({ seq: true, at: true }),
]);

/** Something that happened in the Eliminators, with the moment it was due on the server's clock. */
export const EliminatorHappening = z.object({ at: z.number(), change: EliminatorChange });

/** The last Lot is done. */
const AuctionFinishedDelta = DeltaBase.extend({ type: z.literal("auctionFinished") });

/** What the Auction does to the Lobby: the four kinds of change, without their number and time. */
export const AuctionChange = z.discriminatedUnion("type", [
  LotOpenedDelta.omit({ seq: true, at: true }),
  BidDelta.omit({ seq: true, at: true }),
  LotClosedDelta.omit({ seq: true, at: true }),
  AutoFilledDelta.omit({ seq: true, at: true }),
  AuctionFinishedDelta.omit({ seq: true, at: true }),
]);

/** Something that happened in the Auction, with the moment it was due on the server's clock (which can be earlier than now, because the mock only catches up when asked). */
export const AuctionEvent = z.object({ at: z.number(), change: AuctionChange });

/** One numbered change to the Lobby (someone joined, Locked, left, became Admin, or the Phase changed). Applying deltas in order keeps a client up to date. */
export const Delta = z.discriminatedUnion("type", [
  DeltaBase.extend({
    type: z.literal("joined"),
    participant: ParticipantView,
  }),
  DeltaBase.extend({
    type: z.literal("locked"),
    id: ParticipantId,
    franchise: FranchiseCode,
  }),
  DeltaBase.extend({
    type: z.literal("unlocked"),
    id: ParticipantId,
  }),
  DeltaBase.extend({
    type: z.literal("left"),
    id: ParticipantId,
  }),
  DeltaBase.extend({
    type: z.literal("removed"),
    id: ParticipantId,
  }),
  LotOpenedDelta,
  BidDelta,
  LotClosedDelta,
  AutoFilledDelta,
  AuctionFinishedDelta,
  XiLockedDelta,
  XiUnlockedDelta,
  MatchRevealedDelta,
  SkipVotedDelta,
  EliminatorStartedDelta,
  EliminatorEventDelta,
  EliminatorEndedDelta,
  EliminatorSkipVotedDelta,
  DeltaBase.extend({
    type: z.literal("botTookOver"),
    id: ParticipantId,
  }),
  DeltaBase.extend({
    type: z.literal("adminChanged"),
    id: ParticipantId,
  }),
  DeltaBase.extend({
    type: z.literal("phase"),
    phase: Phase,
    deadlineAt: z.number().nullable(),
  }),
]);

/** The named reasons the game can refuse a command. */
export const ErrorCode = z.enum([
  "not_joined",
  "already_joined",
  "not_admin",
  "wrong_phase",
  "franchise_taken",
  "not_locked",
  "name_taken",
  "invalid_command",
  "already_locked",
  "lobby_full",
  "lobby_started",
  "lobby_not_found",
  "name_not_allowed",
  "no_such_participant",
  "not_in_match",
  "removed",
  "not_ready",
  "replaced",
  "lobby_ended",
  "too_late",
  "bid_closed",
  "bid_outdated",
  "already_leading",
  ...BidRefusal.options,
  ...XiRefusal.options,
]);

/** The reply to a command: `ok` with the new sequence number, or a named error. */
export const CommandResult = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), seq: z.number().int().nonnegative() }),
  z.object({ ok: z.literal(false), error: ErrorCode }),
]);

/** The reply to connecting: either a full snapshot, or just the deltas the client missed. */
export const Resume = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("snapshot"), snapshot: Snapshot }),
  z.object({
    kind: z.literal("deltas"),
    deltas: z.array(Delta),
    /** What the server's clock says now, so screens count down from the right moment. */
    serverNow: z.number(),
  }),
  /** A Bot has taken over this viewer's place; they cannot come back. */
  z.object({ kind: z.literal("replaced") }),
  /** No humans remain, so the Lobby is over. */
  z.object({ kind: z.literal("ended") }),
]);

/** Which Set a Lot belongs to, as a TypeScript type. */
export type AuctionSet = z.infer<typeof AuctionSet>;
/** A Lot still to come, as a TypeScript type. */
export type UpcomingLot = z.infer<typeof UpcomingLot>;
/** A Squad member, as a TypeScript type. */
export type SquadEntry = z.infer<typeof SquadEntry>;
/** A rule that can refuse a Playing XI, as a TypeScript type. */
export type XiRefusal = z.infer<typeof XiRefusal>;
/** Your own Playing XI, as a TypeScript type. */
export type YourXi = z.infer<typeof YourXi>;
/** A Participant's Playing XI choices, as a TypeScript type. */
export type XiPicks = z.infer<typeof XiPicks>;
/** One line of the League table, as a TypeScript type. */
export type StandingRow = z.infer<typeof StandingRow>;
/** One Cricketer Award, as a TypeScript type. */
export type AwardWinnerView = z.infer<typeof AwardWinnerView>;
/** Every Award of the season, as a TypeScript type. */
export type AwardsView = z.infer<typeof AwardsView>;
/** The four Eliminators stages, as a TypeScript type. */
export type EliminatorStage = z.infer<typeof EliminatorStage>;
/** Who won an Eliminators match, as a TypeScript type. */
export type EliminatorResult = z.infer<typeof EliminatorResult>;
/** One condensed event of an Eliminators match, as a TypeScript type. */
export type EliminatorEventView = z.infer<typeof EliminatorEventView>;
/** One Eliminators match so far, as a TypeScript type. */
export type EliminatorMatchView = z.infer<typeof EliminatorMatchView>;
/** The Eliminators so far, as a TypeScript type. */
export type EliminatorsView = z.infer<typeof EliminatorsView>;
/** What the Eliminators do to the Lobby, as a TypeScript type. */
export type EliminatorChange = z.infer<typeof EliminatorChange>;
/** Something that happened in the Eliminators, as a TypeScript type. */
export type EliminatorHappening = z.infer<typeof EliminatorHappening>;
/** One finished league match, as a TypeScript type. */
export type LeagueMatchView = z.infer<typeof LeagueMatchView>;
/** How a batter was dismissed, as a TypeScript type. */
export type DismissalView = z.infer<typeof DismissalView>;
/** The full scorecard of a finished match, as a TypeScript type. */
export type ScorecardView = z.infer<typeof ScorecardView>;
/** The League Phase so far, as a TypeScript type. */
export type LeagueView = z.infer<typeof LeagueView>;
/** A rule that can refuse a bid, as a TypeScript type. */
export type BidRefusal = z.infer<typeof BidRefusal>;
/** How a Squad stands against the rules, as a TypeScript type. */
export type SquadTally = z.infer<typeof SquadTally>;
/** A Cricketer's permitted facts, as a TypeScript type. */
export type CricketerView = z.infer<typeof CricketerView>;
/** The Lot on the block, as a TypeScript type. */
export type AuctionLotView = z.infer<typeof AuctionLotView>;
/** The Auction, as a TypeScript type. */
export type AuctionView = z.infer<typeof AuctionView>;
/** What everyone may see about one Participant, as a TypeScript type. */
export type ParticipantView = z.infer<typeof ParticipantView>;
/** How a Lot ended, as a TypeScript type. */
export type LotResult = z.infer<typeof LotResult>;
/** What the Auction does to the Lobby, as a TypeScript type. */
export type AuctionChange = z.infer<typeof AuctionChange>;
/** An Auction event, as a TypeScript type. */
export type AuctionEvent = z.infer<typeof AuctionEvent>;
/** One Franchise, as a TypeScript type. */
export type FranchiseInfo = z.infer<typeof FranchiseInfo>;
/** A command message, as a TypeScript type (no runtime cost in the browser). */
export type Command = z.infer<typeof Command>;
/** A snapshot, as a TypeScript type. */
export type Snapshot = z.infer<typeof Snapshot>;
/** A delta, as a TypeScript type. */
export type Delta = z.infer<typeof Delta>;
/** A command reply, as a TypeScript type. */
export type CommandResult = z.infer<typeof CommandResult>;
/** A connect reply, as a TypeScript type. */
export type Resume = z.infer<typeof Resume>;
/** A refusal reason, as a TypeScript type. */
export type ErrorCode = z.infer<typeof ErrorCode>;
/** A timing setting, as a TypeScript type. */
export type Timing = z.infer<typeof Timing>;
/** A Lobby stage, as a TypeScript type. */
export type Phase = z.infer<typeof Phase>;
