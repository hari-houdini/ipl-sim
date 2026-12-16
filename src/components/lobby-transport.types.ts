import type { CreateResult } from "../server/mock/mock-hub.adapter";
import type { Command, CommandResult, Resume, Timing } from "../server/protocol/protocol.schema";

/** The reply to asking for a Lobby's view: the usual resume, or `missing` when no Lobby has that code. */
export type ConnectReply = Resume | { kind: "missing" };

/**
 * How the screens talk to a game. The scripted mock reaches it over HTTP routes now, and the real game core will
 * later; tests plug in the mock directly. It is a set of methods, so it is an interface rather than a schema.
 */
export interface LobbyTransport {
  /**
   * Creates a Lobby with the caller as Admin.
   *
   * @param input - The Admin's display name and the timing setting.
   * @returns The new code, or a named error.
   */
  create(input: { name: string; timing: Timing }): Promise<CreateResult>;
  /**
   * Sends one command to the Lobby with this code.
   *
   * @param code - The Lobby code.
   * @param command - The command to send.
   * @returns `ok` with the new sequence number, or a named error.
   */
  send(code: string, command: Command): Promise<CommandResult>;
  /**
   * Asks for the Lobby's current view.
   *
   * @param code - The Lobby code.
   * @param lastSeq - The last event number already seen, if any.
   * @returns A snapshot, the deltas missed, or `missing`.
   */
  connect(code: string, lastSeq?: number): Promise<ConnectReply>;
}
