import { FINAL_COUNTDOWN_SECONDS, SECONDS_PER_MINUTE } from "../server/protocol/phase-flow.const";

/** How fast the dock's clock beats: not at all, quickly, or very quickly. */
export type Pulse = "calm" | "quick" | "urgent";

/**
 * Chooses how hard the dock's clock beats. It only beats for someone who has not Locked a Franchise: quickly in the
 * last minute, very quickly in the last ten seconds. Locking calms it again.
 *
 * @param secondsLeft - Whole seconds to the Deadline, or null when the stage has none.
 * @param locked - Whether this person has Locked a Franchise.
 * @returns The beat.
 */
export function pulseFor(secondsLeft: number | null, locked: boolean): Pulse {
  if (locked || secondsLeft === null || secondsLeft > SECONDS_PER_MINUTE) return "calm";
  return secondsLeft <= FINAL_COUNTDOWN_SECONDS ? "urgent" : "quick";
}

/**
 * Picks the Franchise whose colours the dock wears: the Locked one, else the one being picked.
 *
 * @param lockedCode - The Franchise this person has Locked, or null.
 * @param pickedCode - The Franchise they are considering, or null.
 * @returns The code to theme by, or null for the default colour.
 */
export function dockFranchise(lockedCode: string | null, pickedCode: string | null): string | null {
  return lockedCode ?? pickedCode;
}
