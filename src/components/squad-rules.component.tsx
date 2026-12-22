import { useEffect, useId, useRef, useState } from "react";
import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import type { SquadEntry } from "../server/protocol/protocol.schema";
import { type RequirementRow, squadRequirements } from "./squad-requirements.service";
import SquadWheel, { ROLE_GROUPS, SquadIcon, type SquadIconName } from "./squad-wheel.component";
import Tip from "./tip.component";

/** The inputs the Squad rules button accepts. */
interface SquadRulesProps {
  /** The viewer's own Squad. */
  squad: readonly SquadEntry[];
  /** True once the Auction is over, so a short Squad can be explained. */
  auctionOver?: boolean;
}

/**
 * Says one requirement in full, for screen readers.
 *
 * @param row - The requirement.
 * @returns The sentence.
 */
function sentence({ label, have, need, max, met }: RequirementRow): string {
  return `${label}: you have ${have}. At least ${need}${max === null ? "" : `, at most ${max}`}.${met ? " Met." : ""}`;
}

/**
 * Writes the allowed number as briefly as possible.
 *
 * @param row - The requirement.
 * @returns "3–7", or "4+" when there is no maximum.
 */
function range({ need, max }: RequirementRow): string {
  return max === null ? `${need}+` : `${need}–${max}`;
}

/**
 * The dock button for the Squad rules, and the dialog it opens: a wheel of the Squad places and one picture per rule
 * with how many you have and how many are allowed. Pressing a picture names it, so no hover is needed.
 *
 * @param props - The viewer's Squad, and whether the Auction is over.
 * @returns The button and its dialog.
 */
export default function SquadRules({ squad, auctionOver = false }: SquadRulesProps) {
  const [open, setOpen] = useState(false);
  const [named, setNamed] = useState<string | null>(null);
  const dialogElement = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const tipId = useId();
  const rows = squadRequirements(squad.map((entry) => entry.cricketer));
  const namedRow = rows.find((row) => row.label === named);
  const short = SQUAD_SIZE - squad.length;

  useEffect(() => {
    if (open) dialogElement.current?.showModal();
    else dialogElement.current?.close();
  }, [open]);

  return (
    <>
      <Tip id={tipId} tip={<p>Squad rules</p>}>
        <button
          type="button"
          className="dock-orb"
          aria-label={`Squad rules, ${squad.length} of ${SQUAD_SIZE} players`}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <SquadIcon name="Squad" />
          <span className="fab-count" aria-hidden="true">
            {squad.length}
          </span>
        </button>
      </Tip>
      <dialog
        ref={dialogElement}
        className="squad-dialog"
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
      >
        {open ? (
          <>
            <header>
              <h2 id={titleId}>Squad rules</h2>
              <button
                type="button"
                className="squad-close"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <SquadIcon name="close" />
              </button>
            </header>
            <p className="visually-hidden">
              {squad.length} of {SQUAD_SIZE} players.
            </p>
            <SquadWheel squad={squad} />
            <ul className="squad-rules" aria-label="Squad requirements">
              {rows.map((row) => (
                <li key={row.label} data-met={row.met || undefined}>
                  <button
                    type="button"
                    data-tip={row.label}
                    aria-label={sentence(row)}
                    aria-pressed={named === row.label}
                    onClick={() => setNamed(named === row.label ? null : row.label)}
                  >
                    <span
                      className="squad-badge"
                      data-role={ROLE_GROUPS.find((group) => group.plural === row.label)?.role}
                    >
                      <SquadIcon name={row.label as SquadIconName} />
                    </span>
                  </button>
                  <b aria-hidden="true">{row.met ? `✓ ${row.have}` : row.have}</b>
                  <small aria-hidden="true">{range(row)}</small>
                </li>
              ))}
            </ul>
            <p className="squad-caption" aria-hidden="true">
              {namedRow ? `${namedRow.label} ${range(namedRow)}` : null}
            </p>
            {auctionOver && short > 0 ? (
              <p className="muted">
                {short} {short === 1 ? "place" : "places"} unfilled: no eligible players were left.
              </p>
            ) : null}
          </>
        ) : null}
      </dialog>
    </>
  );
}
