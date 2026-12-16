import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import type { SquadEntry } from "../server/protocol/protocol.schema";
import { formatLakh } from "./money.service";
import { squadRequirements } from "./squad-requirements.service";

/** The inputs the Squad view accepts. */
interface SquadViewProps {
  /** The Cricketers in the Squad, with what each cost. */
  squad: readonly SquadEntry[];
  /** True once the Auction is over, so a short Squad can be explained. */
  auctionOver?: boolean;
}

/**
 * Shows a Squad: how far it is towards each requirement (Roles, Uncapped Indians, Overseas) in words, and the
 * Cricketers in it with their price, marking the ones the server auto-filled.
 *
 * @param props - The Squad, and whether the Auction is over.
 * @returns The Squad view.
 */
export default function SquadView({ squad, auctionOver = false }: SquadViewProps) {
  const rows = squadRequirements(squad.map((entry) => entry.cricketer));
  return (
    <div className="squad">
      <h3>
        Squad: {squad.length} of {SQUAD_SIZE}
      </h3>
      <ul aria-label="Squad requirements" className="requirements">
        {rows.map((row) => (
          <li key={row.label}>
            <span>{row.label}</span>{" "}
            <span className="muted">
              {row.have} of {row.need} needed{row.max === null ? "" : `, at most ${row.max}`}
              {row.met ? ", met" : ""}
            </span>
          </li>
        ))}
      </ul>
      {auctionOver && squad.length < SQUAD_SIZE ? (
        <p>
          Not enough Cricketers were left that the rules allowed, so this Squad has{" "}
          {SQUAD_SIZE - squad.length} {SQUAD_SIZE - squad.length === 1 ? "place" : "places"} short
          of {SQUAD_SIZE}.
        </p>
      ) : null}
      {squad.length === 0 ? (
        <p className="muted">No Cricketers yet.</p>
      ) : (
        <ul aria-label="Squad members">
          {squad.map(({ cricketer, priceLakh, autoFilled }) => (
            <li key={cricketer.id}>
              <span>{cricketer.name}</span>{" "}
              <span className="muted">
                {cricketer.role}, {formatLakh(priceLakh)}
                {autoFilled ? ", auto-filled" : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
