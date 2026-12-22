import { useId } from "react";
import Tip from "./tip.component";

/** The inputs the waiting marker accepts. */
interface WaitingMarkerProps {
  /** The Admin's display name. */
  adminName: string;
  /** The name of the stage the Admin will move to, such as "Auction". */
  nextLabel: string;
  /** Set where no popup should appear; screen readers still hear its words. */
  quiet?: boolean;
}

/**
 * Stands where the Admin's Advance button would be, for everyone else: a dashed orb saying who they are waiting for.
 *
 * @param props - The Admin's name and the next stage.
 * @returns The marker with its tooltip.
 */
export default function WaitingMarker({ adminName, nextLabel, quiet }: WaitingMarkerProps) {
  const tipId = useId();
  return (
    <Tip
      id={tipId}
      quiet={quiet}
      className="advance"
      tip={
        <p>
          {adminName}, the Admin, moves everyone on to the {nextLabel}.
        </p>
      }
    >
      <span
        className="dock-orb advance-wait"
        role="img"
        aria-label={`Waiting for ${adminName}`}
        aria-describedby={tipId}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: reachable by keyboard so its tooltip can be read
        tabIndex={0}
      >
        <svg className="orb-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M7 3h10M7 21h10M8 3v3l4 5 4-5V3M8 21v-3l4-5 4 5v3" />
        </svg>
      </span>
    </Tip>
  );
}
