import {
  FINAL_COUNTDOWN_SECONDS,
  HALF_MINUTE_SECONDS,
  MS_PER_SECOND,
  SECONDS_PER_MINUTE,
} from "../server/protocol/phase-flow.const";

/** The moments (seconds left) at which assistive technology is told the time, largest first. */
const MILESTONE_SECONDS = [SECONDS_PER_MINUTE, HALF_MINUTE_SECONDS, FINAL_COUNTDOWN_SECONDS, 0];

/** What the screen reader says at each milestone. */
const MILESTONE_TEXT: Record<number, string> = {
  [SECONDS_PER_MINUTE]: "1 minute left.",
  [HALF_MINUTE_SECONDS]: "30 seconds left.",
  [FINAL_COUNTDOWN_SECONDS]: "10 seconds left.",
  0: "Time is up. The Admin can now move on.",
};

/** The numbers needed to work out how long is left. */
interface RemainingInput {
  /** When the Deadline is, on the server's clock. */
  deadlineAt: number;
  /** What time the server said it was when it sent this. */
  serverNow: number;
  /** How long this screen has waited since receiving that message, on its own clock. */
  elapsedLocalMs: number;
}

/**
 * Works out the time left without trusting this device's clock: the server says how far away the Deadline was when it
 * sent the message, and this screen subtracts the time it has waited since.
 *
 * @param input - The Deadline, the server's time and how long the screen has waited.
 * @returns Milliseconds left, never below zero.
 */
export function remainingMs({ deadlineAt, serverNow, elapsedLocalMs }: RemainingInput): number {
  return Math.max(0, deadlineAt - serverNow - elapsedLocalMs);
}

/**
 * Writes a time as minutes and seconds, rounding up so it never shows 0:00 before the time is really up.
 *
 * @param ms - Milliseconds left.
 * @returns For example "1:30".
 */
export function formatClock(ms: number): string {
  const totalSeconds = Math.ceil(ms / MS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Decides what, if anything, a screen reader should hear as the countdown moves: only the milestone just crossed, so
 * the time is not read out every second.
 *
 * @param previousSeconds - Whole seconds left at the last tick.
 * @param seconds - Whole seconds left now.
 * @returns A short sentence, or an empty string when no milestone was crossed.
 */
export function announcementCrossing(previousSeconds: number, seconds: number): string {
  if (seconds >= previousSeconds) return "";
  const crossed = MILESTONE_SECONDS.filter(
    (milestone) => previousSeconds > milestone && seconds <= milestone,
  );
  const last = crossed.at(-1);
  return last === undefined ? "" : (MILESTONE_TEXT[last] ?? "");
}
