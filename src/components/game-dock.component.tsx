import { type ReactNode, useId } from "react";
import DeadlineCountdown from "./deadline-countdown.component";
import type { Pulse } from "./dock-pulse.service";
import Tip from "./tip.component";

/** The inputs the game dock accepts. */
interface GameDockProps {
  /** The Franchise whose colours the dock wears, or null for the default colour. */
  franchise: string | null;
  /** How hard the clock beats. */
  pulse?: Pulse;
  /** The next-step control: the Admin's Advance button or the waiting marker. */
  advance?: ReactNode;
  /** The stage's own main button, such as Lock. */
  action?: ReactNode;
  /** The ring clock, when the stage has a Deadline. */
  clock?: ReactNode;
  /** The Invite and People buttons. */
  fabs?: ReactNode;
}

/**
 * The one bar of game controls at the foot of the screen: a pane with the next step and the stage's button, the clock in
 * its own round pane, and a pane with Invite and People. Without a clock the panes join into one.
 *
 * @param props - The colours, the beat and what goes in each place.
 * @returns The dock.
 */
export default function GameDock({
  franchise,
  pulse = "calm",
  advance,
  action,
  clock,
  fabs,
}: GameDockProps) {
  return (
    <section
      className="dock"
      aria-label="Game controls"
      data-franchise={franchise ?? undefined}
      data-pulse={pulse}
      data-clock={clock ? "" : undefined}
    >
      <div className="dock-pane dock-before">
        {advance}
        {action}
      </div>
      {clock}
      <div className="dock-pane dock-after">{fabs}</div>
    </section>
  );
}

/** The inputs the ring clock accepts. */
interface RingClockProps {
  /** What the clock is counting towards, shown in its tooltip. */
  label: string;
  /** Milliseconds left. */
  remainingMs: number;
  /** How long the whole Deadline is, in milliseconds. */
  totalMs: number;
  /** A short mark in the middle of the ring, such as a Franchise code. */
  mark?: string | null;
}

/**
 * The time left drawn as a ring that empties. The minutes and seconds are in its tooltip, and screen readers hear the
 * milestones.
 *
 * @param props - The label, the time left, the whole time and the middle mark.
 * @returns The clock.
 */
export function RingClock({ label, remainingMs, totalMs, mark }: RingClockProps) {
  const tipId = useId();
  const left = Math.min(1, Math.max(0, remainingMs / totalMs));
  return (
    <Tip
      id={tipId}
      className="dock-pane dock-clockwrap"
      tip={<DeadlineCountdown label={label} remainingMs={remainingMs} />}
    >
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for form fields; this only groups the drawn clock */}
      <div
        className="dock-clock"
        role="group"
        aria-label="Time left"
        aria-describedby={tipId}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: reachable by keyboard so its tooltip can be read
        tabIndex={0}
      >
        <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          <circle className="ring-track" cx="32" cy="32" r="28" />
          <circle
            className="ring-fill"
            cx="32"
            cy="32"
            r="28"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={1 - left}
          />
        </svg>
        <span className="dock-mark" aria-hidden="true">
          {mark ?? (
            <svg className="hourglass" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M7 3h10M7 21h10M8 3v3l4 5 4-5V3M8 21v-3l4-5 4 5v3" />
            </svg>
          )}
        </span>
      </div>
    </Tip>
  );
}
