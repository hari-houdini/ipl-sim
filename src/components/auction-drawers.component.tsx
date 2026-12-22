import type { AuctionView, ParticipantView } from "../server/protocol/protocol.schema";
import type { SoldEntry } from "./auction-stage.service";
import { formatLakh } from "./money.service";

/**
 * A small Franchise code chip, in the Franchise's own colours.
 *
 * @param props - The Franchise code.
 * @returns The chip.
 */
export function TeamChip({ code }: { code: string }) {
  return (
    <span className="team-chip" data-franchise={code}>
      {code}
    </span>
  );
}

/**
 * Lists every sold Cricketer with the buying Franchise and the price, dearest first.
 *
 * @param props - The sales.
 * @returns The list, or a short line when nothing has sold yet.
 */
export function SoldList({ entries }: { entries: readonly SoldEntry[] }) {
  if (entries.length === 0) return <p className="muted">Nobody has been sold yet.</p>;
  return (
    <ul className="drawer-list" aria-label="Sold Cricketers">
      {entries.map((entry) => (
        <li key={entry.cricketer.id}>
          <span>{entry.cricketer.name}</span>
          <TeamChip code={entry.buyerCode} />
          <strong className="tabular">{formatLakh(entry.priceLakh)}</strong>
        </li>
      ))}
    </ul>
  );
}

/**
 * Lists the Lots still to come, read only, and says how many more there are beyond the ones shown.
 *
 * @param props - The upcoming Lots and how many Lots are left in all.
 * @returns The list.
 */
export function LeftList({
  upcoming,
  leftCount,
}: {
  upcoming: AuctionView["upcoming"];
  leftCount: number;
}) {
  const unseen = Math.max(0, leftCount - upcoming.length);
  return (
    <>
      <ol aria-label="Upcoming Lots" className="drawer-list">
        {upcoming.map((next) => (
          <li key={next.cricketer.id}>
            <span>{next.cricketer.name}</span>
            <span className="muted">
              {next.cricketer.role}, {next.set}
            </span>
          </li>
        ))}
      </ol>
      {unseen > 0 ? <p className="muted">And {unseen} more after these.</p> : null}
    </>
  );
}

/**
 * Shows one Participant's Squad grouped by Role, with the price each Cricketer cost.
 *
 * @param props - The Participant.
 * @returns The Squad by Role.
 */
export function SquadByRole({ person }: { person: ParticipantView }) {
  const roles = [...new Set(person.squad.map((entry) => entry.cricketer.role))];
  if (roles.length === 0) return <p className="muted">No Cricketers yet.</p>;
  return (
    <>
      {roles.map((role) => (
        <section key={role}>
          <h3>{role}</h3>
          <ul className="drawer-list">
            {person.squad
              .filter((entry) => entry.cricketer.role === role)
              .map((entry) => (
                <li key={entry.cricketer.id}>
                  <span>{entry.cricketer.name}</span>
                  <strong className="tabular">{formatLakh(entry.priceLakh)}</strong>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}
