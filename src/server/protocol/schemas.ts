// Server-only. The browser imports the inferred TYPES with `import type`, never this runtime.
import { z } from "zod";

export const PROTOCOL_VERSION = 1;

export const Phase = z.enum(["lobby", "franchise-selection", "auction"]);
export const FranchiseCode = z.string().regex(/^[A-Z]{2,4}$/);
export const ParticipantId = z.string().min(1).max(32);
const Name = z.string().trim().min(1).max(24);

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
]);

export const ParticipantView = z.object({
  id: ParticipantId,
  name: Name,
  franchise: FranchiseCode.nullable(),
  locked: z.boolean(),
  isAdmin: z.boolean(),
});

export const Snapshot = z.object({
  v: z.literal(PROTOCOL_VERSION),
  seq: z.number().int().nonnegative(),
  you: ParticipantId,
  phase: Phase,
  participants: z.array(ParticipantView),
});

export const Delta = z.discriminatedUnion("type", [
  z.object({
    seq: z.number().int().positive(),
    at: z.number(),
    type: z.literal("joined"),
    participant: ParticipantView,
  }),
  z.object({
    seq: z.number().int().positive(),
    at: z.number(),
    type: z.literal("locked"),
    id: ParticipantId,
    franchise: FranchiseCode,
  }),
  z.object({
    seq: z.number().int().positive(),
    at: z.number(),
    type: z.literal("unlocked"),
    id: ParticipantId,
  }),
  z.object({
    seq: z.number().int().positive(),
    at: z.number(),
    type: z.literal("left"),
    id: ParticipantId,
  }),
  z.object({
    seq: z.number().int().positive(),
    at: z.number(),
    type: z.literal("phase"),
    phase: Phase,
  }),
]);

export const ErrorCode = z.enum([
  "not_joined",
  "already_joined",
  "not_admin",
  "wrong_phase",
  "franchise_taken",
  "not_locked",
  "name_taken",
  "invalid_command",
]);

export const CommandResult = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), seq: z.number().int().nonnegative() }),
  z.object({ ok: z.literal(false), error: ErrorCode }),
]);

export const Resume = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("snapshot"), snapshot: Snapshot }),
  z.object({ kind: z.literal("deltas"), deltas: z.array(Delta) }),
]);

export type Command = z.infer<typeof Command>;
export type Snapshot = z.infer<typeof Snapshot>;
export type Delta = z.infer<typeof Delta>;
export type CommandResult = z.infer<typeof CommandResult>;
export type Resume = z.infer<typeof Resume>;
export type Phase = z.infer<typeof Phase>;
