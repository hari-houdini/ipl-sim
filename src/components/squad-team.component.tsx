import { useState } from "react";
import type { SquadEntry } from "../server/protocol/protocol.schema";
import { isOverseas } from "../server/protocol/squad-rules.service";
import { formatLakh } from "./money.service";
import SquadWheel, { ROLE_GROUPS, SquadIcon } from "./squad-wheel.component";

/** The kinds of player the drawer marks: the icon, the word for it, and who has it. */
const TRAITS = [
  { key: "Overseas", word: "Overseas", has: (entry: SquadEntry) => isOverseas(entry.cricketer) },
  {
    key: "Uncapped Indians",
    word: "Uncapped Indian",
    has: (entry: SquadEntry) => !isOverseas(entry.cricketer) && !entry.cricketer.capped,
  },
  {
    key: "Auto-filled",
    word: "Filled automatically",
    has: (entry: SquadEntry) => entry.autoFilled,
  },
] as const;

/** What a chip can count and light up: each Role group, then each kind of player. */
const FILTERS = [
  ...ROLE_GROUPS.map(({ role, plural }) => ({
    key: plural,
    word: plural,
    role,
    has: (entry: SquadEntry) => entry.cricketer.role === role,
  })),
  ...TRAITS.map((trait) => ({ ...trait, role: undefined })),
];

/**
 * One player: a Role disc, the name, a mark for each trait and the price. Pressing the row spells the pictures out.
 *
 * @param props - The Squad entry, and whether to light the row up.
 * @returns The row.
 */
function PlayerRow({ entry, lit }: { entry: SquadEntry; lit: boolean }) {
  const { role, name } = entry.cricketer;
  const marks = TRAITS.filter((trait) => trait.has(entry));
  const words = [role, ...marks.map((trait) => trait.word)];
  return (
    <li data-lit={lit || undefined}>
      <details>
        <summary>
          <span className="squad-badge" data-role={role} data-tip={role}>
            <SquadIcon name={ROLE_GROUPS.find((group) => group.role === role)?.plural ?? "Squad"} />
          </span>
          <span className="squad-name">{name}</span>
          <span className="squad-marks" aria-hidden="true">
            {marks.map((trait) => (
              <span
                key={trait.key}
                className="squad-mark"
                data-kind={trait.key}
                data-tip={trait.word}
              >
                <SquadIcon name={trait.key} />
              </span>
            ))}
          </span>
          <span className="squad-price">{formatLakh(entry.priceLakh)}</span>
          <span className="visually-hidden">, {words.join(", ")}</span>
        </summary>
        <p aria-hidden="true">{words.join(" · ")}</p>
      </details>
    </li>
  );
}

/**
 * A team's players in its drawer: the Squad wheel, a chip counting each Role group and each kind of player (pressing one names it and
 * lights those players up), and one list in Role order.
 *
 * @param props - The team's Squad.
 * @returns The wheel, the chips and the list.
 */
export default function SquadTeam({ squad }: { squad: readonly SquadEntry[] }) {
  const [picked, setPicked] = useState<(typeof FILTERS)[number] | null>(null);
  if (squad.length === 0) {
    return (
      <div className="squad-empty">
        <SquadWheel squad={squad} />
        <p>No players yet</p>
      </div>
    );
  }
  return (
    <div className="squad-team">
      <SquadWheel squad={squad} />
      <p className="visually-hidden">{squad.length} players.</p>
      <div className="squad-chips">
        {FILTERS.map((trait) => {
          const pressed = picked?.key === trait.key;
          const count = squad.filter(trait.has).length;
          return (
            <button
              key={trait.key}
              type="button"
              data-kind={trait.key}
              data-role={trait.role}
              data-tip={pressed ? undefined : trait.word}
              aria-pressed={pressed}
              aria-label={`${trait.word}: ${count}`}
              onClick={() => setPicked(pressed ? null : trait)}
            >
              <SquadIcon name={trait.key} />
              {/* Written as in the spoken name, so speech control users can say what they see. */}
              {pressed ? <span>{`${trait.word}: `}</span> : null}
              <b>{count}</b>
            </button>
          );
        })}
      </div>
      <ul className="squad-list" aria-label="Players">
        {ROLE_GROUPS.flatMap(({ role }) =>
          squad
            .filter((entry) => entry.cricketer.role === role)
            .map((entry) => (
              <PlayerRow key={entry.cricketer.id} entry={entry} lit={picked?.has(entry) ?? false} />
            )),
        )}
      </ul>
    </div>
  );
}
