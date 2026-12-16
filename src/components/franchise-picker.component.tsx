import { useState } from "react";
import { FRANCHISES } from "../server/protocol/franchise.const";
import type { Snapshot } from "../server/protocol/protocol.schema";

/** The inputs the Franchise picker accepts. */
interface FranchisePickerProps {
  /** Everyone in the Lobby, so it can show who holds which Franchise. */
  participants: Snapshot["participants"];
  /** The viewer's own public id. */
  youId: string;
  /** True once the Deadline has passed and Franchises can no longer change. */
  isFinal: boolean;
  /** Called with the Franchise code when the viewer Locks their choice. */
  onLock: (code: string) => void;
  /** Called when the viewer Unlocks to choose again. */
  onUnlock: () => void;
}

/**
 * Lets a Participant choose, Lock and (until the Deadline) Unlock a Franchise. Every Franchise is shown by name and
 * code only, with who holds it, so the taken state is live for everyone. A Franchise someone else holds cannot be
 * picked; if someone Locks the one you were about to, your choice is dropped.
 *
 * @param props - The Lobby's Participants, the viewer's id, whether Franchises are final and the Lock and Unlock callbacks.
 * @returns The picker.
 */
export default function FranchisePicker({
  participants,
  youId,
  isFinal,
  onLock,
  onUnlock,
}: FranchisePickerProps) {
  const [choice, setChoice] = useState<string | null>(null);
  const me = participants.find((person) => person.id === youId);
  /**
   * Finds who holds a Franchise.
   *
   * @param code - The Franchise code.
   * @returns The Participant or Bot holding it, if any.
   */
  const holderOf = (code: string) => participants.find((person) => person.franchise === code);
  const pick = choice && !holderOf(choice) ? choice : null;
  const mine = FRANCHISES.find((franchise) => franchise.code === me?.franchise);
  const locked = Boolean(me?.locked);
  return (
    <fieldset className="panel">
      <legend>{locked ? "Your Franchise" : "Choose your Franchise"}</legend>
      <ul className="franchises">
        {FRANCHISES.map((franchise) => {
          const holder = holderOf(franchise.code);
          const heldByOther = holder !== undefined && holder.id !== youId;
          return (
            <li key={franchise.code}>
              <label>
                <input
                  type="radio"
                  name="franchise"
                  value={franchise.code}
                  checked={locked ? me?.franchise === franchise.code : pick === franchise.code}
                  disabled={locked || heldByOther}
                  onChange={() => setChoice(franchise.code)}
                />{" "}
                {franchise.name} ({franchise.code})
                {heldByOther ? <span className="muted"> taken by {holder.name}</span> : null}
              </label>
            </li>
          );
        })}
      </ul>
      {locked ? (
        <p>
          You locked {mine?.name}. {isFinal ? "Franchises are final." : null}
          {isFinal ? null : (
            <button type="button" className="button button-quiet" onClick={onUnlock}>
              Unlock
            </button>
          )}
        </p>
      ) : (
        <button
          type="button"
          className="button"
          disabled={pick === null || isFinal}
          onClick={() => pick && onLock(pick)}
        >
          Lock Franchise
        </button>
      )}
      {isFinal && !locked ? (
        <p className="muted">The Deadline has passed. Franchises are being handed out.</p>
      ) : null}
    </fieldset>
  );
}
