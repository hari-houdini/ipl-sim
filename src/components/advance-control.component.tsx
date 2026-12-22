import { useId } from "react";
import Tip from "./tip.component";

/** The inputs the advance control accepts. */
interface AdvanceControlProps {
  /** The name of the stage this leads to, such as "Auction". */
  nextLabel: string;
  /** The button's words; defaults to "Advance to" and the stage name. */
  label?: string;
  /** Why the Admin must wait, or null when they may go. */
  blockedReason: string | null;
  /** How far the stage is towards being ready, from 0 to 1; drawn as an arc round the button. */
  progress?: number;
  /** Set where no popup should appear; screen readers still hear its words. */
  quiet?: boolean;
  /** Called when the Admin presses the button while it is allowed. */
  onAdvance: () => void;
}

/**
 * The Admin's round button for moving the Lobby to its next stage. Its spoken name always says which stage it leads to,
 * and its tooltip shows it. When the rules say the Admin must wait, the button is marked unavailable (but stays in the
 * keyboard order) and the reason is linked to it, so a screen reader announces why.
 *
 * @param props - The stage it leads to, an optional label, the reason to wait, the readiness and the callback.
 * @returns The button with its tooltip.
 */
export default function AdvanceControl({
  nextLabel,
  label,
  blockedReason,
  progress = blockedReason ? 0 : 1,
  quiet,
  onAdvance,
}: AdvanceControlProps) {
  const tipId = useId();
  /** Moves on, unless the rules say to wait. */
  const press = () => {
    if (!blockedReason) onAdvance();
  };
  return (
    <Tip
      id={tipId}
      quiet={quiet}
      className="advance"
      tip={
        <>
          <p>Next: {nextLabel}</p>
          {blockedReason ? <p>{blockedReason}</p> : null}
        </>
      }
    >
      <button
        type="button"
        className="dock-orb advance-go"
        aria-disabled={blockedReason ? "true" : undefined}
        aria-describedby={tipId}
        onClick={press}
      >
        <svg className="orb-ring" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <circle
            cx="24"
            cy="24"
            r="22"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={1 - progress}
          />
        </svg>
        <svg className="orb-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6 6l6 6-6 6M13 6l6 6-6 6" />
        </svg>
        <span className="visually-hidden">{label ?? `Advance to ${nextLabel}`}</span>
      </button>
    </Tip>
  );
}
