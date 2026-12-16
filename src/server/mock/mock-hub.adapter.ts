import { z } from "zod";
import { newLobbyCode } from "../game/lobby-code.service";
import { type CommandResult, ErrorCode, type Resume, Timing } from "../protocol/protocol.schema";
import { FakeClock, MockLobby } from "./mock-lobby.adapter";

/** What a browser sends to create a Lobby: the Admin's display name and the timing setting. */
export const CreateLobbyInput = z.object({
  name: z.string().trim().min(1).max(24),
  timing: Timing,
});

/** The reply to creating a Lobby: its new code, or a named error. */
export const CreateResult = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), code: z.string() }),
  z.object({ ok: z.literal(false), error: ErrorCode }),
]);
/** The reply to creating a Lobby. */
export type CreateResult = z.infer<typeof CreateResult>;

/** The reply to connecting by code: a normal resume, or `missing` when no Lobby has that code. */
export type HubResume = Resume | { kind: "missing" };

/**
 * A pretend directory of Lobbies for the mock: it creates Lobbies, finds them by code and passes messages on. The real
 * game core will do this job over the network later. It holds live handles (a map of Lobbies), so it is not a schema.
 */
export class MockHub {
  private readonly lobbies = new Map<string, MockLobby>();

  /**
   * @param clock - The clock every Lobby time-stamps its events with.
   * @param makeCode - Makes a new Lobby code; replaced in tests to know the code in advance.
   */
  constructor(
    private readonly clock = new FakeClock(),
    private readonly makeCode: () => string = newLobbyCode,
  ) {}

  /**
   * Creates a Lobby with the viewer as its first Participant, and so its Admin.
   *
   * @param viewer - The creator's session ID.
   * @param raw - The unchecked name and timing.
   * @returns The new code, or a named error (nothing is created on error).
   */
  create(viewer: string, raw: unknown): CreateResult {
    const input = CreateLobbyInput.safeParse(raw);
    if (!input.success) return { ok: false, error: "invalid_command" };
    let code = this.makeCode();
    while (this.lobbies.has(code)) code = this.makeCode();
    const lobby = new MockLobby(this.clock, code, input.data.timing);
    const joined = lobby.send(viewer, { type: "join", name: input.data.name });
    if (!joined.ok) return joined;
    this.lobbies.set(code, lobby);
    return { ok: true, code };
  }

  /**
   * Passes a message to the Lobby with this code.
   *
   * @param code - The Lobby code as typed (capitals or lower case).
   * @param viewer - The viewer's session ID.
   * @param raw - The unchecked message.
   * @returns The Lobby's reply, or `lobby_not_found`.
   */
  send(code: string, viewer: string, raw: unknown): CommandResult {
    const lobby = this.lobbies.get(code.toUpperCase());
    return lobby ? lobby.send(viewer, raw) : { ok: false, error: "lobby_not_found" };
  }

  /**
   * Connects a viewer to the Lobby with this code.
   *
   * @param code - The Lobby code as typed.
   * @param viewer - The viewer's session ID.
   * @param lastSeq - The last event number the viewer saw, if any.
   * @returns The Lobby's resume, or `missing`.
   */
  connect(code: string, viewer: string, lastSeq?: number): HubResume {
    return this.lobbies.get(code.toUpperCase())?.connect(viewer, lastSeq) ?? { kind: "missing" };
  }
}
