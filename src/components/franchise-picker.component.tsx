import { useId, useState } from "react";
import { FRANCHISES } from "../server/protocol/franchise.const";
import { MS_PER_SECOND } from "../server/protocol/phase-flow.const";
import type { Snapshot } from "../server/protocol/protocol.schema";
import DeadlineCountdown from "./deadline-countdown.component";
import { dockFranchise, pulseFor } from "./dock-pulse.service";

/** The inputs the Franchise picker accepts. */
interface FranchisePickerProps {
  /** Everyone in the Lobby, so it can show who holds which Franchise. */
  participants: Snapshot["participants"];
  /** The viewer's own public id. */
  youId: string;
  /** True once the Deadline has passed and Franchises can no longer change. */
  isFinal: boolean;
  /** Milliseconds left to the Deadline, or null when there is none. */
  remainingMs?: number | null;
  /** Called with the Franchise code when the viewer Locks their choice. */
  onLock: (code: string) => void;
  /** Called when the viewer Unlocks to choose again. */
  onUnlock: () => void;
}

/** A lock drawn beside a taken Franchise, as decoration. */
const LOCK_ICON = (
  <svg
    className="plaque-lock"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="5" y="11" width="14" height="9" rx="2.5" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

/**
 * Lets a Participant choose, Lock and (until the Deadline) Unlock a Franchise. Each Franchise is a frosted plaque with
 * its code, a large faint copy of the code, its name and its status: Open, Selected, You, or just the owner's name when
 * someone holds it. Real radio buttons sit under the pictures, so keyboards and screen readers get a normal group. A
 * floating dock keeps the countdown and the Lock button in view, wears the chosen team's colours and beats faster as
 * time runs out for someone who has not Locked. If someone Locks the Franchise you were about to pick, your choice is
 * dropped and announced.
 *
 * @param props - The Lobby's Participants, the viewer's id, whether Franchises are final, the time left and the callbacks.
 * @returns The picker.
 */
export default function FranchisePicker({
  participants,
  youId,
  isFinal,
  remainingMs = null,
  onLock,
  onUnlock,
}: FranchisePickerProps) {
  const groupId = useId();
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
  const lostTo = choice ? holderOf(choice) : undefined;
  const lostName = FRANCHISES.find((franchise) => franchise.code === choice)?.name;
  const mine = FRANCHISES.find((franchise) => franchise.code === me?.franchise);
  const pickName = FRANCHISES.find((franchise) => franchise.code === pick)?.name;
  const locked = Boolean(me?.locked);
  const secondsLeft = remainingMs === null ? null : Math.ceil(remainingMs / MS_PER_SECOND);
  const pulse = pulseFor(secondsLeft, locked);
  const theme = dockFranchise(locked ? (me?.franchise ?? null) : null, pick);
  return (
    <fieldset className="franchise-picker">
      <legend className="visually-hidden">
        {locked ? "Your Franchise" : "Choose your Franchise"}
      </legend>
      <ul className="franchises plaques">
        {FRANCHISES.map((franchise) => {
          const holder = holderOf(franchise.code);
          const heldByOther = holder !== undefined && holder.id !== youId;
          const yours = holder !== undefined && holder.id === youId;
          const selected = pick === franchise.code && !locked;
          // A Bot is only a stand-in for an empty Franchise, so its plaque says "Taken" rather than naming it.
          const holderName = heldByOther && !holder.isBot ? holder.name : null;
          const status = heldByOther
            ? (holderName ?? "Taken")
            : yours
              ? "You"
              : selected
                ? "Selected"
                : "Open";
          const inputId = `${groupId}-${franchise.code}`;
          return (
            <li
              key={franchise.code}
              className={`tile${heldByOther ? " held" : ""}${selected || yours ? " selected" : ""}`}
            >
              <input
                id={inputId}
                type="radio"
                name="franchise"
                value={franchise.code}
                checked={locked ? me?.franchise === franchise.code : pick === franchise.code}
                disabled={locked || heldByOther}
                onChange={() => setChoice(franchise.code)}
              />
              <span className="plaque" data-franchise={franchise.code} aria-hidden="true">
                <span className="plaque-pill">{franchise.code}</span>
                <b className="plaque-mark">{franchise.code}</b>
                {heldByOther ? LOCK_ICON : null}
                <span className="plaque-name">{franchise.name}</span>
                <span className="plaque-status">{status}</span>
              </span>
              <label htmlFor={inputId} className="visually-hidden">
                {franchise.name} ({franchise.code})
                {heldByOther ? `, taken${holderName ? ` by ${holderName}` : ""}` : ""}
              </label>
            </li>
          );
        })}
      </ul>
      <p role="status" className="franchise-note">
        {lostTo && lostName
          ? `${lostTo.name} locked ${lostName}. Your choice was dropped. Pick another.`
          : ""}
      </p>
      <div className="dock" data-franchise={theme ?? undefined} data-pulse={pulse}>
        <div className="dock-clock">
          {remainingMs === null ? null : (
            <DeadlineCountdown label="Time left" remainingMs={remainingMs} />
          )}
        </div>
        <p className="dock-message">
          {locked ? (
            <>
              You locked {mine?.name}. {isFinal ? "Franchises are final." : null}
            </>
          ) : pulse !== "calm" ? (
            "Lock a Franchise before time is up."
          ) : pickName ? (
            `You picked ${pickName}. Lock it so nobody else can take it.`
          ) : (
            "You haven't chosen a Franchise yet."
          )}
        </p>
        {locked ? (
          isFinal ? null : (
            <button type="button" className="button button-quiet" onClick={onUnlock}>
              Unlock
            </button>
          )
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
      </div>
      {isFinal && !locked ? (
        <p className="muted">The Deadline has passed. Franchises are being handed out.</p>
      ) : null}
    </fieldset>
  );
}
