import { useId, useState } from "react";
import { MAX_OVERSEAS } from "../server/match/match.const";
import type { SquadEntry, YourXi } from "../server/protocol/protocol.schema";
import { XI_SIZE } from "../server/protocol/squad-rules.const";
import { isOverseas } from "../server/protocol/squad-rules.service";
import { bowlingHint, moveItem, toggleCricketer, xiProblem } from "./xi-selection.service";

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
  const cricketers = squad.map((entry) => entry.cricketer);
  const byId = new Map(cricketers.map((cricketer) => [cricketer.id, cricketer]));
  const locked = yourXi?.locked === true;
  const frozen = locked || deadlinePassed;
  const overseas = cricketers.filter(
    (cricketer) => xi.includes(cricketer.id) && isOverseas(cricketer),
  ).length;
  const problem = xiProblem(cricketers, xi, impact);
  const lockReason = deadlinePassed ? "The Deadline has passed." : problem;
  const bench = cricketers.filter((cricketer) => !xi.includes(cricketer.id));
  return (
    <div className="playing-xi">
      <p>
        {xi.length} of {XI_SIZE} chosen, {overseas} Overseas (at most {MAX_OVERSEAS}).
      </p>
      <p className="muted">{bowlingHint(cricketers, xi)}</p>
      <fieldset disabled={frozen}>
        <legend>Your XI (tick eleven; the order you tick is the batting order)</legend>
        <ul className="squad-picks">
          {cricketers.map((cricketer) => (
            <li key={cricketer.id}>
              <label>
                <input
                  type="checkbox"
                  checked={xi.includes(cricketer.id)}
                  disabled={frozen || (!xi.includes(cricketer.id) && xi.length >= XI_SIZE)}
                  onChange={() => {
                    const next = toggleCricketer(xi, cricketer.id);
                    setXi(next);
                    if (impact && next.includes(impact)) setImpact(null);
                  }}
                />{" "}
                {cricketer.name}{" "}
                <span className="muted">
                  {cricketer.role}, {cricketer.country}
                  {isOverseas(cricketer) ? ", Overseas" : ""}
                  {cricketer.capped ? "" : ", Uncapped"}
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
          ? bench.map((cricketer) => (
              <label key={cricketer.id}>
                <input
                  type="radio"
                  name="impact-player"
                  checked={impact === cricketer.id}
                  disabled={frozen}
                  onChange={() => setImpact(cricketer.id)}
                />{" "}
                {cricketer.name}{" "}
                <span className="muted">
                  {cricketer.role}, {cricketer.country}
                </span>
              </label>
            ))
          : null}
      </fieldset>
      <h3>Batting order</h3>
      <ol aria-label="Batting order" className="batting-order">
        {xi.map((id, index) => {
          const cricketer = byId.get(id);
          const name = cricketer?.name ?? id;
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
