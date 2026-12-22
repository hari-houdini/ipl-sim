import { useId, useState } from "react";
import type { CricketerView } from "../server/protocol/protocol.schema";
import { ROLE_GROUPS, SquadIcon } from "./squad-wheel.component";
import Tip from "./tip.component";
import { Action, Glyph, groupOf, Who } from "./xi-parts.component";
import type { XiPicker } from "./xi-picks.service";

/** A Role, or everyone. */
type Filter = "All" | (typeof ROLE_GROUPS)[number]["role"];

/**
 * Says why a list of bench Cricketers is empty.
 *
 * @param filter - The Role being shown.
 * @param squad - The whole Squad.
 * @returns The sentence.
 */
function emptyWords(filter: Filter, squad: readonly CricketerView[]): string {
  if (filter === "All") return "Your whole Squad is in the XI.";
  const group = groupOf(filter);
  const owned = squad.filter((cricketer) => cricketer.role === filter).length;
  if (owned === 0) return `No ${group?.plural} in your Squad.`;
  return owned === 1
    ? `Your only ${filter} is in the XI.`
    : `All ${owned} ${group?.plural} are in your XI.`;
}

/**
 * The bench: everyone in the Squad but not in the XI (the Impact Player stays listed, lit up), filtered by Role icons.
 *
 * @param props - The shared choices.
 * @returns The filter and the list, or why it is empty.
 */
export default function Bench({ picker }: { picker: XiPicker }) {
  const [filter, setFilter] = useState<Filter>("All");
  const tipBase = useId();
  const waiting = picker.cricketers.filter((cricketer) => !picker.xi.includes(cricketer.id));
  const shown = waiting.filter((cricketer) => filter === "All" || cricketer.role === filter);
  return (
    <>
      <fieldset className="bench-filter">
        <legend className="visually-hidden">Show Role</legend>
        {(["All", ...ROLE_GROUPS.map((group) => group.role)] as Filter[]).map((option) => {
          const group = groupOf(option);
          const count = waiting.filter(
            (cricketer) => option === "All" || cricketer.role === option,
          ).length;
          return (
            <Tip key={option} id={`${tipBase}-${option}`} tip={group?.plural ?? "Everyone"}>
              <label>
                <input
                  type="radio"
                  name="role"
                  checked={filter === option}
                  onChange={() => setFilter(option)}
                />
                {group ? <SquadIcon name={group.plural} /> : <span aria-hidden="true">All</span>}
                <span className="visually-hidden">{group?.plural ?? "Everyone"},</span>
                <b>{count}</b>
              </label>
            </Tip>
          );
        })}
      </fieldset>
      {shown.length === 0 ? (
        <p className="xi-empty">
          <SquadIcon name={groupOf(filter)?.plural ?? "Squad"} />
          {emptyWords(filter, picker.cricketers)}
        </p>
      ) : (
        <ul className="bench-list" aria-label="Bench">
          {shown.map((cricketer) => (
            <li
              key={cricketer.id}
              className="xi-row"
              data-impact={picker.impactPlayer === cricketer.id || undefined}
              style={picker.slides(cricketer.id)}
            >
              <Who cricketer={cricketer} />
              <span className="xi-actions">
                <Action
                  className="xi-impact"
                  label={`Impact Player: ${cricketer.name}`}
                  tip={
                    picker.impactPlayer === cricketer.id ? "Impact Player" : "Make Impact Player"
                  }
                  refusal={
                    picker.impactPlayer === cricketer.id && !picker.frozen
                      ? null
                      : picker.refusalAsImpact(cricketer.id)
                  }
                  pressed={picker.impactPlayer === cricketer.id}
                  onPress={() =>
                    picker.setImpact(picker.impactPlayer === cricketer.id ? null : cricketer.id)
                  }
                >
                  <Glyph name="impact" />
                </Action>
                <Action
                  label={`Add to XI: ${cricketer.name}`}
                  tip="Add to XI"
                  refusal={picker.refusal(cricketer.id)}
                  onPress={() => picker.toggle(cricketer.id)}
                >
                  <Glyph name="plus" />
                </Action>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
