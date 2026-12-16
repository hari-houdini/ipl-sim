import {
  FINAL_COUNTDOWN_SECONDS,
  HALF_MINUTE_SECONDS,
  MS_PER_SECOND,
  SECONDS_PER_MINUTE,
} from "../server/protocol/phase-flow.const";

/** One moment a screen reader is told the time, and what it hears. */
export interface Milestone {
  /** Whole seconds left at which it is spoken. */
  seconds: number;
  /** What is spoken. */
  text: string;
}

/** The moments (seconds left) at which assistive technology is told the time for a stage Deadline. */
export const DEADLINE_MILESTONES: readonly Milestone[] = [
  { seconds: SECONDS_PER_MINUTE, text: "1 minute left." },
  { seconds: HALF_MINUTE_SECONDS, text: "30 seconds left." },
  { seconds: FINAL_COUNTDOWN_SECONDS, text: "10 seconds left." },
  { seconds: 0, text: "Time is up. The Admin can now move on." },
];

/** How many digits the seconds are shown with. */
const SECONDS_DIGITS = 2;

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
  return `${minutes}:${String(seconds).padStart(SECONDS_DIGITS, "0")}`;
}

/**
 * Decides what, if anything, a screen reader should hear as the countdown moves: only the milestone just crossed, so
 * the time is not read out every second.
 *
 * @param previousSeconds - Whole seconds left at the last tick.
 * @param seconds - Whole seconds left now.
 * @param milestones - The moments to speak at, largest first (a stage Deadline by default).
 * @returns A short sentence, or an empty string when no milestone was crossed.
 */
export function announcementCrossing(
  previousSeconds: number,
  seconds: number,
  milestones: readonly Milestone[] = DEADLINE_MILESTONES,
): string {
  if (seconds >= previousSeconds) return "";
  const crossed = milestones.filter(
    (milestone) => previousSeconds > milestone.seconds && seconds <= milestone.seconds,
  );
  return crossed.at(-1)?.text ?? "";
}
