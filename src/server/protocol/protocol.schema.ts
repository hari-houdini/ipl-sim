// Server-only. The browser imports the inferred TYPES with `import type`, never this runtime.
import { z } from "zod";
import { LobbyCode } from "../game/room-command.schema";
import { MAX_PARTICIPANTS, NAME_MAX } from "./lobby-limits.const";
import { PHASES, TIMINGS } from "./phase-flow.const";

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
  z.object({
    type: z.literal("setXI"),
    xi: z.array(z.string().min(1)).length(11),
    impactPlayer: z.string().min(1),
  }),
  z.object({ type: z.literal("voteSkip") }),
  z.object({ type: z.literal("advance") }),
  z.object({ type: z.literal("leave") }),
  z.object({ type: z.literal("remove"), id: ParticipantId }),
]);

/** One Franchise as shown to people: its short code and its full name. Names and codes only, never logos (CONTEXT.md). */
export const FranchiseInfo = z.object({ code: FranchiseCode, name: z.string().min(1) });

/** What everyone may see about one Participant: name, Franchise, whether they have Locked, and whether they are the Admin. */
export const ParticipantView = z.object({
  id: ParticipantId,
  name: Name,
  franchise: FranchiseCode.nullable(),
  locked: z.boolean(),
  isAdmin: z.boolean(),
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
  participants: z.array(ParticipantView),
});

/** Fields every Delta carries: its sequence number and the time it happened. */
const DeltaBase = z.object({ seq: z.number().int().positive(), at: z.number() });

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
  "removed",
  "not_ready",
  "replaced",
  "lobby_ended",
  "too_late",
]);

/** The reply to a command: `ok` with the new sequence number, or a named error. */
export const CommandResult = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), seq: z.number().int().nonnegative() }),
  z.object({ ok: z.literal(false), error: ErrorCode }),
]);

/** The reply to connecting: either a full snapshot, or just the deltas the client missed. */
export const Resume = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("snapshot"), snapshot: Snapshot }),
  z.object({ kind: z.literal("deltas"), deltas: z.array(Delta) }),
  /** A Bot has taken over this viewer's place; they cannot come back. */
  z.object({ kind: z.literal("replaced") }),
  /** No humans remain, so the Lobby is over. */
  z.object({ kind: z.literal("ended") }),
]);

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
