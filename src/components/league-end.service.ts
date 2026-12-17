import type { Snapshot, StandingRow } from "../server/protocol/protocol.schema";

/** How many Franchises reach the Eliminators. */
export const QUALIFIERS = 4;

/** Who goes through to the Eliminators when the League is over. */
export interface LeagueOutcome {
  /** The Franchise codes of the top four, best first. */
  qualified: string[];
  /** The names of the humans whose Franchise is in the top four. */
  humansQualified: string[];
  /** True when none of the humans' Franchises is in the top four. */
  nobodyQualified: boolean;
}

/**
 * Works out who reaches the Eliminators from the final League table. Bots do not count towards "nobody qualified".
 *
 * @param table - The final League table, best first.
 * @param participants - Everyone in the Lobby.
 * @returns The top four, which humans are among them, and whether no human is.
 */
export function leagueOutcome(
  table: readonly StandingRow[],
  participants: Snapshot["participants"],
): LeagueOutcome {
  const qualified = table.slice(0, QUALIFIERS).map((row) => row.code);
  const humansQualified = participants
    .filter((person) => !person.isBot && person.franchise && qualified.includes(person.franchise))
    .map((person) => person.name);
  return { qualified, humansQualified, nobodyQualified: humansQualified.length === 0 };
}
