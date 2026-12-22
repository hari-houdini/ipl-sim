import { useId } from "react";
import { createPortal } from "react-dom";
import type { SquadEntry, XiPicks, YourXi } from "../server/protocol/protocol.schema";
import { XI_SIZE } from "../server/protocol/squad-rules.const";
import Tip from "./tip.component";
import Bench from "./xi-bench.component";
import Order from "./xi-order.component";
import { Glyph } from "./xi-parts.component";
import { useXiPicks } from "./xi-picks.service";
import XiRules from "./xi-rules.component";
import { DEADLINE_PASSED } from "./xi-selection.service";

/** The inputs the Playing XI screen accepts. */
interface PlayingXiProps {
  /** The viewer's Squad. */
  squad: readonly SquadEntry[];
  /** The XI the server has for the viewer (Locked or saved), or null before any. */
  yourXi: YourXi | null;
  /** True once the Deadline has passed, so nothing can change. */
  deadlinePassed: boolean;
  /** Called with the viewer's picks when they Lock. */
  onLock: (picks: XiPicks) => void;
  /** Called when the viewer Unlocks a Locked XI. */
  onUnlock: () => void;
  /** The dock's place for this stage's buttons; null until it is on the page. Left out, they sit under the lists. */
  slot?: HTMLElement | null;
}

/**
 * Where a Participant picks their eleven in batting order, the Impact Player from the bench, a captain and a vice
 * captain, then Locks them from the dock. Buttons that cannot be used stay in place and say why.
 *
 * @param props - The Squad, the saved XI, whether it is too late, the callbacks and the dock's slot.
 * @returns The Playing XI screen.
 */
export default function PlayingXi({
  squad,
  yourXi,
  deadlinePassed,
  onLock,
  onUnlock,
  slot,
}: PlayingXiProps) {
  const picker = useXiPicks(squad, yourXi, deadlinePassed);
  const tipId = useId();
  const orderId = useId();
  const benchId = useId();
  const reason = deadlinePassed ? DEADLINE_PASSED : picker.locked ? null : picker.problem;
  const words = picker.locked ? "Unlock Playing XI" : "Lock Playing XI";

  /** Locks or Unlocks, or says why it cannot. */
  const press = () => {
    if (reason) return picker.say(reason);
    if (picker.locked) return onUnlock();
    const { impactPlayer, captain, viceCaptain } = picker.draft;
    if (impactPlayer && captain && viceCaptain)
      onLock({ xi: picker.draft.xi, impactPlayer, captain, viceCaptain });
  };

  const buttons = (
    <>
      <XiRules picker={picker} />
      <Tip id={tipId} tip={<p>{reason ?? words}</p>}>
        <button
          type="button"
          className="dock-orb advance-go xi-lock"
          aria-label={words}
          aria-describedby={tipId}
          aria-disabled={reason ? true : undefined}
          onClick={press}
        >
          <Glyph name={picker.locked ? "unlock" : "lock"} />
          <svg className="orb-ring" viewBox="0 0 58 58" aria-hidden="true">
            <circle
              cx="29"
              cy="29"
              r="27"
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset={1 - picker.xi.length / XI_SIZE}
            />
          </svg>
        </button>
      </Tip>
    </>
  );

  return (
    <div className="xi">
      <div className="split">
        <section className="glass-panel" aria-labelledby={orderId} tabIndex={-1}>
          <h3 id={orderId}>Batting order</h3>
          <Order picker={picker} />
        </section>
        <section className="glass-panel" aria-labelledby={benchId} tabIndex={-1}>
          <h3 id={benchId}>Bench</h3>
          <Bench picker={picker} />
        </section>
      </div>
      {slot === undefined ? buttons : slot && createPortal(buttons, slot)}
      <p role="status" className="visually-hidden">
        {picker.said}
      </p>
    </div>
  );
}
