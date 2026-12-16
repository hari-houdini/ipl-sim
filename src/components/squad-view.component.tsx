import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import type { SquadEntry } from "../server/protocol/protocol.schema";
import { formatLakh } from "./money.service";
import { squadRequirements } from "./squad-requirements.service";

/** The inputs the Squad view accepts. */
interface SquadViewProps {
  /** The Cricketers in the Squad, with what each cost. */
  squad: readonly SquadEntry[];
}

/**
 * Shows a Squad: how far it is towards each requirement (Roles, Uncapped Indians, Overseas) in words, and the
 * Cricketers in it with their price, marking the ones the server auto-filled.
 *
 * @param props - The Squad.
 * @returns The Squad view.
 */
export default function SquadView({ squad }: SquadViewProps) {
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
