import { useId } from "react";

/** The inputs the advance control accepts. */
interface AdvanceControlProps {
  /** The name of the stage this leads to, such as "Auction". */
  nextLabel: string;
  /** The button's words; defaults to "Advance to" and the stage name. */
  label?: string;
  /** Why the Admin must wait, or null when they may go. */
  blockedReason: string | null;
  /** Called when the Admin presses the button while it is allowed. */
  onAdvance: () => void;
}

/**
 * The Admin's button for moving the Lobby to its next stage. It always says which stage it leads to. When the rules
 * say the Admin must wait, the button is marked unavailable (but stays in the keyboard order) and the reason is
 * linked to it, so a screen reader announces why.
 *
 * @param props - The stage it leads to, an optional label, the reason to wait and the callback.
 * @returns The button with its hint.
 */
export default function AdvanceControl({
  nextLabel,
  label,
  blockedReason,
  onAdvance,
}: AdvanceControlProps) {
  const reasonId = useId();
  /** Moves on, unless the rules say to wait. */
  const press = () => {
    if (!blockedReason) onAdvance();
  };
  return (
    <div className="advance">
      <button
        type="button"
        className="button"
        aria-disabled={blockedReason ? "true" : undefined}
        aria-describedby={blockedReason ? reasonId : undefined}
        onClick={press}
      >
        {label ?? `Advance to ${nextLabel}`}
      </button>
      <p className="muted">Next: {nextLabel}</p>
      {blockedReason ? (
        <p id={reasonId} className="muted">
          {blockedReason}
        </p>
      ) : null}
    </div>
  );
}
