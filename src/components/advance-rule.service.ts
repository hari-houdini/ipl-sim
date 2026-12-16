import type { Snapshot } from "../server/protocol/protocol.schema";

/**
 * Says why the Admin must wait before moving the Lobby on, or null when they may go. It mirrors the game's own rule
 * (which is enforced on the server too): in Franchise selection everyone must have Locked, unless the Deadline has
 * passed.
 *
 * @param snapshot - The Lobby as the Admin sees it.
 * @param deadlinePassed - Whether the stage's Deadline has run out.
 * @returns A sentence naming who is holding things up, or null.
 */
export function advanceBlockReason(snapshot: Snapshot, deadlinePassed: boolean): string | null {
  if (snapshot.phase === "auction" && snapshot.auction?.finished === false) {
    return "The Auction is still under way.";
  }
  if (snapshot.phase !== "franchise-selection" || deadlinePassed) return null;
  const waiting = snapshot.participants
    .filter((person) => !person.isBot && !person.locked)
    .map((person) => person.name);
  if (waiting.length === 0) return null;
  const names =
    waiting.length === 1 ? waiting[0] : `${waiting.slice(0, -1).join(", ")} and ${waiting.at(-1)}`;
  return `Waiting for ${names} to Lock a Franchise, or for the Deadline to pass.`;
}
