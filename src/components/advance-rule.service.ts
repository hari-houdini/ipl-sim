import { leagueIsOver } from "../server/protocol/league-table.service";
import type { Snapshot } from "../server/protocol/protocol.schema";
import { championOf } from "./bracket.service";

/**
 * Joins names in plain words: "Ann", "Ann and Bo", "Ann, Bo and Cy".
 *
 * @param names - One or more names.
 * @returns The names as one phrase.
 */
export function joinNames(names: readonly string[]): string {
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * Says whether the current stage has finished for this viewer, so the waiting screen can show: the Auction is over when
 * its last Lot is done, the League Phase is over when its last match is revealed, and the Playing XI is over when this person has Locked, everyone has, or time is up.
 *
 * @param snapshot - The Lobby as this person sees it.
 * @param deadlinePassed - Whether the stage's Deadline has run out.
 * @returns True when there is nothing more to do in this stage.
 */
export function stageIsOver(snapshot: Snapshot, deadlinePassed: boolean): boolean {
  if (snapshot.phase === "auction") return snapshot.auction?.finished === true;
  if (snapshot.phase === "league") return snapshot.league !== null && leagueIsOver(snapshot.league);
  if (snapshot.phase === "eliminators")
    return championOf(snapshot.eliminators?.matches ?? []) !== null;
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
  if (snapshot.phase === "league" && !(snapshot.league && leagueIsOver(snapshot.league))) {
    return "The League Phase is still under way.";
  }
  if (snapshot.phase === "eliminators" && !championOf(snapshot.eliminators?.matches ?? [])) {
    return "The Eliminators are still under way.";
  }
  if (snapshot.phase === "playing-xi" && !deadlinePassed) {
    const waiting = snapshot.participants.filter((person) => !person.isBot && !person.xiLocked);
    if (waiting.length > 0) {
      return `Waiting for ${joinNames(waiting.map((person) => person.name))} to Lock a Playing XI, or for the Deadline to pass.`;
    }
  }
  if (snapshot.phase !== "franchise-selection" || deadlinePassed) return null;
  const waiting = snapshot.participants
    .filter((person) => !person.isBot && !person.locked)
    .map((person) => person.name);
  if (waiting.length === 0) return null;
  return `Waiting for ${joinNames(waiting)} to Lock a Franchise, or for the Deadline to pass.`;
}
