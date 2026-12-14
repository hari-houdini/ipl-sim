import type { Command, CommandResult, Resume } from "./protocol.schema";

/**
 * The one doorway (seam) between the screens and the game. The mock and, later, the real game
 * core both implement it.
 */
export interface LobbyAdapter {
  /**
   * Handles one message from a viewer. The message is untrusted, so it is validated first.
   *
   * @param viewer - The viewer's session ID.
   * @param raw - The unchecked message as received.
   * @returns `ok` with the new sequence number, or a named error.
   */
  send(viewer: string, raw: unknown): CommandResult;
  /**
   * Connects or reconnects a viewer.
   *
   * @param viewer - The viewer's session ID.
   * @param lastSeq - The last event number the viewer saw, if any.
   * @returns Exactly the missed deltas when `lastSeq` is given, otherwise a full snapshot.
   */
  connect(viewer: string, lastSeq?: number): Resume;
}

export type { Command };
