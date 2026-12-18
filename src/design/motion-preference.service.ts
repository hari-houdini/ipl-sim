/** The two states of the Pause motion toggle. */
export type MotionState = "running" | "paused";

/** Where the visitor's choice is remembered in the browser. */
export const MOTION_STORAGE_KEY = "ipl-sim:motion";

/** The small slice of browser storage this module needs, so tests can pass a stand-in. */
export interface MotionStorage {
  /** Reads a saved value, or null when nothing is saved. */
  getItem(key: string): string | null;
  /** Saves a value. */
  setItem(key: string, value: string): void;
}

/**
 * Reads the saved motion choice. Storage can be blocked (private windows), so a failure counts as "no choice yet".
 *
 * @param storage - Where choices are kept.
 * @returns The saved text, or null when there is none or storage is blocked.
 */
export function readMotion(storage: Pick<MotionStorage, "getItem">): string | null {
  try {
    return storage.getItem(MOTION_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Saves the motion choice, ignoring a blocked store so the toggle still works for this visit.
 *
 * @param storage - Where choices are kept.
 * @param state - The choice to remember.
 */
export function saveMotion(storage: Pick<MotionStorage, "setItem">, state: MotionState): void {
  try {
    storage.setItem(MOTION_STORAGE_KEY, state);
  } catch {
    // Private windows can refuse storage; the choice then lasts for this visit only.
  }
}

/**
 * Decides what the toggle starts as: a remembered choice wins, otherwise the system's reduced-motion setting.
 *
 * @param saved - The text saved earlier, or null.
 * @param systemReducesMotion - Whether the system asks for reduced motion.
 * @returns "paused" or "running".
 */
export function startingMotion(saved: string | null, systemReducesMotion: boolean): MotionState {
  if (saved === "paused" || saved === "running") return saved;
  return systemReducesMotion ? "paused" : "running";
}

/**
 * Flips the toggle.
 *
 * @param state - The current state.
 * @returns The other state.
 */
export function nextMotion(state: MotionState): MotionState {
  return state === "running" ? "paused" : "running";
}

/**
 * Says whether motion should be left out right now: the visitor paused it, or never chose and the system asks for less.
 * A visitor who pressed Resume motion wins over the system setting.
 *
 * @param choice - The page's `data-motion` value: "paused", "running" or nothing.
 * @param systemReducesMotion - Whether the system asks for reduced motion.
 * @returns True when animations and delays should be skipped.
 */
export function motionIsStill(choice: string | undefined, systemReducesMotion: boolean): boolean {
  if (choice === "paused") return true;
  if (choice === "running") return false;
  return systemReducesMotion;
}
