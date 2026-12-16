import { useId, useState } from "react";
import { MAX_OVERSEAS } from "../server/match/match.const";
import type { SquadEntry, YourXi } from "../server/protocol/protocol.schema";
import { XI_SIZE } from "../server/protocol/squad-rules.const";
import { isOverseas } from "../server/protocol/squad-rules.service";
import { bowlingHint, moveItem, toggleMember, xiProblem } from "./xi-selection.service";

/** The inputs the Playing XI screen accepts. */
interface PlayingXiProps {
  /** The viewer's Squad. */
  squad: readonly SquadEntry[];
  /** The XI the server has for the viewer (Locked or saved), or null before any. */
  yourXi: YourXi | null;
  /** True once the Deadline has passed, so nothing can change. */
  deadlinePassed: boolean;
  /** Called with the eleven ids in batting order and the Impact Player when the viewer Locks. */
  onLock: (xi: string[], impactPlayer: string) => void;
  /** Called when the viewer Unlocks a Locked XI. */
  onUnlock: () => void;
}

/**
 * Where a Participant picks their eleven, an Impact Player from the bench and the batting order, then Locks it. The
 * order Cricketers are ticked in becomes the batting order, which can be changed with Move up and Move down buttons
 * (they work with a pointer or a keyboard). Buttons that cannot be used are marked unavailable and say why, instead of
 * disappearing.
 *
 * @param props - The Squad, the saved XI, whether it is too late, and the Lock and Unlock callbacks.
 * @returns The Playing XI screen.
 */
export default function PlayingXi({
  squad,
  yourXi,
  deadlinePassed,
  onLock,
  onUnlock,
}: PlayingXiProps) {
  const [xi, setXi] = useState<string[]>(yourXi?.xi ?? []);
  const [impact, setImpact] = useState<string | null>(yourXi?.impactPlayer ?? null);
  const reasonId = useId();
  const members = squad.map((entry) => entry.cricketer);
  const byId = new Map(members.map((member) => [member.id, member]));
  const locked = yourXi?.locked === true;
  const frozen = locked || deadlinePassed;
  const overseas = xi.filter((id) => {
    const member = byId.get(id);
    return member ? isOverseas(member) : false;
  }).length;
  const problem = xiProblem(members, xi, impact);
  const lockReason = deadlinePassed ? "The Deadline has passed." : problem;
  const bench = members.filter((member) => !xi.includes(member.id));
  return (
    <div className="playing-xi">
      <p>
        {xi.length} of {XI_SIZE} chosen, {overseas} Overseas (at most {MAX_OVERSEAS}).
      </p>
      <p className="muted">{bowlingHint(members, xi)}</p>
      <fieldset disabled={frozen}>
        <legend>Your XI (tick eleven; the order you tick is the batting order)</legend>
        <ul className="squad-picks">
          {members.map((member) => (
            <li key={member.id}>
              <label>
                <input
                  type="checkbox"
                  checked={xi.includes(member.id)}
                  disabled={frozen || (!xi.includes(member.id) && xi.length >= XI_SIZE)}
                  onChange={() => {
                    const next = toggleMember(xi, member.id);
                    setXi(next);
                    if (impact && next.includes(impact)) setImpact(null);
                  }}
                />{" "}
                {member.name}{" "}
                <span className="muted">
                  {member.role}, {member.country}
                  {isOverseas(member) ? ", Overseas" : ""}
                  {member.capped ? "" : ", Uncapped"}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset disabled={frozen}>
        <legend>Impact Player (from your bench)</legend>
        {bench.length === 0 ? <p className="muted">Choose your XI first.</p> : null}
        {xi.length === XI_SIZE
          ? bench.map((member) => (
              <label key={member.id}>
                <input
                  type="radio"
                  name="impact-player"
                  checked={impact === member.id}
                  disabled={frozen}
                  onChange={() => setImpact(member.id)}
                />{" "}
                {member.name}{" "}
                <span className="muted">
                  {member.role}, {member.country}
                </span>
              </label>
            ))
          : null}
      </fieldset>
      <h3>Batting order</h3>
      <ol aria-label="Batting order" className="batting-order">
        {xi.map((id, index) => {
          const member = byId.get(id);
          const name = member?.name ?? id;
          return (
            <li key={id}>
              <span>{name}</span>{" "}
              <button
                type="button"
                className="button button-quiet"
                aria-label={`Move ${name} up`}
                aria-disabled={frozen || index === 0 ? "true" : undefined}
                onClick={() => {
                  if (!frozen) setXi(moveItem(xi, index, -1));
                }}
              >
                Up
              </button>{" "}
              <button
                type="button"
                className="button button-quiet"
                aria-label={`Move ${name} down`}
                aria-disabled={frozen || index === xi.length - 1 ? "true" : undefined}
                onClick={() => {
                  if (!frozen) setXi(moveItem(xi, index, 1));
                }}
              >
                Down
              </button>
            </li>
          );
        })}
      </ol>
      {locked ? (
        <button
          type="button"
          className="button"
          aria-disabled={deadlinePassed ? "true" : undefined}
          aria-describedby={deadlinePassed ? reasonId : undefined}
          onClick={() => {
            if (!deadlinePassed) onUnlock();
          }}
        >
          Unlock Playing XI
        </button>
      ) : (
        <button
          type="button"
          className="button"
          aria-disabled={lockReason ? "true" : undefined}
          aria-describedby={lockReason ? reasonId : undefined}
          onClick={() => {
            if (!lockReason && impact) onLock(xi, impact);
          }}
        >
          Lock Playing XI
        </button>
      )}
      {locked && deadlinePassed ? (
        <p id={reasonId} className="muted">
          The Deadline has passed, so your XI is final.
        </p>
      ) : null}
      {!locked && lockReason ? (
        <p id={reasonId} className="muted">
          {lockReason}
        </p>
      ) : null}
    </div>
  );
}
