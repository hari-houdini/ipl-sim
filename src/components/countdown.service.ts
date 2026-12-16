import { useEffect, useRef, useState } from "react";
import { MS_PER_SECOND } from "../server/protocol/phase-flow.const";
import { remainingMs } from "./deadline.service";

/** The optional settings of {@link useCountdown}. */
interface CountdownOptions {
  /** Reads this device's clock in milliseconds; tests pass a controllable one. */
  now?: () => number;
  /** How often the screen refreshes, in milliseconds. */
  tickMs?: number;
}

/** How often the countdown refreshes by default: once a second. */
const DEFAULT_TICK_MS = MS_PER_SECOND;

/**
 * Counts down to a Deadline without trusting this device's clock: it notes when the server's message arrived and
 * subtracts only the time that has passed since, on this device's own clock.
 *
 * @param deadlineAt - When the Deadline falls on the server's clock, or null when there is none.
 * @param serverNow - What the server's clock said when it sent the message.
 * @param options - A clock to read and how often to refresh.
 * @returns Milliseconds left (0 once it has run out), or null when there is no Deadline.
 */
export function useCountdown(
  deadlineAt: number | null,
  serverNow: number,
  { now = Date.now, tickMs = DEFAULT_TICK_MS }: CountdownOptions = {},
): number | null {
  const [, refresh] = useState(0);
  const received = useRef({ key: "", at: 0 });
  const key = `${deadlineAt}:${serverNow}`;
  if (received.current.key !== key) received.current = { key, at: now() };
  useEffect(() => {
    if (deadlineAt === null) return;
    /** Redraws the countdown with the time now left. */
    const tick = () => refresh((count) => count + 1);
    const timer = setInterval(tick, tickMs);
    return () => clearInterval(timer);
  }, [deadlineAt, tickMs]);
  if (deadlineAt === null) return null;
  return remainingMs({ deadlineAt, serverNow, elapsedLocalMs: now() - received.current.at });
}
