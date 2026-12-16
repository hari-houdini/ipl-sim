import type { Snapshot } from "../server/protocol/protocol.schema";

/**
 * Says whether the current stage has finished for this viewer, so the waiting screen can show: the Auction is over when
 * its last Lot is done, and the Playing XI is over when this person has Locked, everyone has, or time is up.
 *
 * @param snapshot - The Lobby as this person sees it.
 * @param deadlinePassed - Whether the stage's Deadline has run out.
 * @returns True when there is nothing more to do in this stage.
 */
export function stageIsOver(snapshot: Snapshot, deadlinePassed: boolean): boolean {
  if (snapshot.phase === "auction") return snapshot.auction?.finished === true;
  if (snapshot.phase !== "playing-xi") return true;
  const me = snapshot.participants.find((person) => person.id === snapshot.you);
  return deadlinePassed || me?.xiLocked === true;
}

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
