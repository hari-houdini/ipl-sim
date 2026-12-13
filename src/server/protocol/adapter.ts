import type { Command, CommandResult, Resume } from "./schemas";

/** The one seam between UI and game. The mock and the real game core both implement it. */
export interface LobbyAdapter {
  /** Handle a raw, untrusted message from a viewer (a session id). Validates before acting. */
  send(viewer: string, raw: unknown): CommandResult;
  /** Connect or reconnect. With lastSeq, returns exactly the missed deltas; otherwise a snapshot. */
  connect(viewer: string, lastSeq?: number): Resume;
}

export type { Command };
