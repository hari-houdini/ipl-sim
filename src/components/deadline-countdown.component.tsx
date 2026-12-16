import { useRef, useState } from "react";
import { MS_PER_SECOND } from "../server/protocol/phase-flow.const";
import {
  announcementCrossing,
  DEADLINE_MILESTONES,
  formatClock,
  type Milestone,
} from "./deadline.service";

/** The inputs the countdown accepts. */
interface DeadlineCountdownProps {
  /** What the clock is counting towards, such as "Time to Lock a Franchise". */
  label: string;
  /** Milliseconds left. */
  remainingMs: number;
  /** The moments to announce, largest first; defaults to the stage Deadline ones. */
  milestones?: readonly Milestone[];
}

/**
 * Shows the time left to a Deadline. The ticking digits are hidden from assistive technology; a separate polite
 * status line speaks only at milestones (a minute, thirty seconds, ten seconds and time up), so nobody is read the
 * time every second. Running out of time does not move the game on; only the Admin does that.
 *
 * @param props - The label and the time left.
 * @returns The countdown.
 */
export default function DeadlineCountdown({
  label,
  remainingMs,
  milestones = DEADLINE_MILESTONES,
}: DeadlineCountdownProps) {
  const seconds = Math.ceil(remainingMs / MS_PER_SECOND);
  const previous = useRef(seconds);
  const [announcement, setAnnouncement] = useState("");
  if (previous.current !== seconds) {
    const spoken = announcementCrossing(previous.current, seconds, milestones);
    previous.current = seconds;
    if (spoken) setAnnouncement(spoken);
  }
  return (
    <div className="countdown">
      <p className="muted">{label}</p>
      <p className="clock" aria-hidden="true">
        {formatClock(remainingMs)}
      </p>
      <p role="status" className="visually-hidden">
        {announcement}
      </p>
    </div>
  );
}
