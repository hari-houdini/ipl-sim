import type { EliminatorMatchView, Snapshot } from "./protocol.schema";

/**
 * Finds the humans (not Bots) whose Franchise is playing in a match. Only they can vote to skip it.
 *
 * @param match - The match.
 * @param participants - Everyone in the Lobby.
 * @returns The humans whose Franchise is the home or away side.
 */
export function humansInMatch(
  match: Pick<EliminatorMatchView, "home" | "away">,
  participants: Snapshot["participants"],
): Snapshot["participants"] {
  return participants.filter(
    (person) =>
      !person.isBot && (person.franchise === match.home || person.franchise === match.away),
  );
}
