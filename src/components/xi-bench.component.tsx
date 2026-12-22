import { useState } from "react";
import type { CricketerView } from "../server/protocol/protocol.schema";
import { ROLE_GROUPS, SquadIcon } from "./squad-wheel.component";
import { Action, Glyph, Who } from "./xi-parts.component";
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
  const group = ROLE_GROUPS.find(({ role }) => role === filter);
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
export default function Bench({ xi }: { xi: XiPicker }) {
  const [filter, setFilter] = useState<Filter>("All");
  const waiting = xi.cricketers.filter((cricketer) => !xi.xi.includes(cricketer.id));
  const shown = waiting.filter((cricketer) => filter === "All" || cricketer.role === filter);
  return (
    <>
      <fieldset className="bench-filter">
        <legend className="visually-hidden">Show Role</legend>
        {(["All", ...ROLE_GROUPS.map((group) => group.role)] as Filter[]).map((option) => {
          const group = ROLE_GROUPS.find(({ role }) => role === option);
          const count = waiting.filter((one) => option === "All" || one.role === option).length;
          return (
            <label key={option} data-tip={group?.plural ?? "Everyone"}>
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
          );
        })}
      </fieldset>
      {shown.length === 0 ? (
        <p className="xi-empty">
          <SquadIcon name={ROLE_GROUPS.find(({ role }) => role === filter)?.plural ?? "Squad"} />
          {emptyWords(filter, xi.cricketers)}
        </p>
      ) : (
        <ul className="bench-list" aria-label="Bench">
          {shown.map((cricketer) => (
            <li
              key={cricketer.id}
              className="xi-row"
              data-impact={xi.impactPlayer === cricketer.id || undefined}
              style={xi.slides(cricketer.id)}
            >
              <Who cricketer={cricketer} />
              <span className="xi-actions">
                <Action
                  className="xi-impact"
                  label={`Impact Player: ${cricketer.name}`}
                  tip={xi.impactPlayer === cricketer.id ? "Impact Player" : "Make Impact Player"}
                  refusal={
                    xi.impactPlayer === cricketer.id && !xi.frozen
                      ? null
                      : xi.refusalAsImpact(cricketer.id)
                  }
                  pressed={xi.impactPlayer === cricketer.id}
                  onPress={() =>
                    xi.setImpact(xi.impactPlayer === cricketer.id ? null : cricketer.id)
                  }
                >
                  <Glyph name="impact" />
                </Action>
                <Action
                  label={`Add to XI: ${cricketer.name}`}
                  tip="Add to XI"
                  refusal={xi.refusal(cricketer.id)}
                  onPress={() => xi.toggle(cricketer.id)}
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
