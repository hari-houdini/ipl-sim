// Server-only. The shapes the mock hub accepts and returns.
import { z } from "zod";
import { NAME_MAX } from "../protocol/lobby-limits.const";
import { ErrorCode, Resume, Timing } from "../protocol/protocol.schema";

/** What a browser sends to create a Lobby: the Admin's display name and the timing setting. */
export const CreateLobbyInput = z.object({
  name: z.string().trim().min(1).max(NAME_MAX),
  timing: Timing,
});
/** What a browser sends to create a Lobby. */
export type CreateLobbyInput = z.infer<typeof CreateLobbyInput>;

/** The reply to creating a Lobby: its new code, or a named error. */
export const CreateResult = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), code: z.string() }),
  z.object({ ok: z.literal(false), error: ErrorCode }),
]);
/** The reply to creating a Lobby. */
export type CreateResult = z.infer<typeof CreateResult>;

/** The reply to connecting by code: a normal resume, or `missing` when no Lobby has that code. */
export const HubResume = z.union([Resume, z.object({ kind: z.literal("missing") })]);
/** The reply to connecting by code. */
export type HubResume = z.infer<typeof HubResume>;
