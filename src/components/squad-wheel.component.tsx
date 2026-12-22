import type { CSSProperties } from "react";
import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import type { SquadEntry } from "../server/protocol/protocol.schema";

/** The Roles in the order they are shown, with their plural words. */
export const ROLE_GROUPS = [
  { role: "Batter", plural: "Batters" },
  { role: "Wicketkeeper", plural: "Wicketkeepers" },
  { role: "All-rounder", plural: "All-rounders" },
  { role: "Bowler", plural: "Bowlers" },
] as const;

/** One drawn icon for each thing the Squad screens show, on a 24 by 24 grid. */
const ICONS = {
  Batters: "M14 3l7 7-8 8-6-6zM8.500 14.500L3.500 19.500",
  Bowlers: "M12 4a8 8 0 1 0 .01 0zM8 5.500c3 4 3 9 0 13M16 5.500c-3 4-3 9 0 13",
  "All-rounders": "M12 3l5 5-7 7-5-5zM7.500 12.500L3.500 16.500M17.500 15a3 3 0 1 0 .01 0z",
  Wicketkeepers:
    "M8 21v-5l-3.500-4a1.6 1.6 0 0 1 2.500-2l1.500 1.500V5a1.500 1.500 0 0 1 3 0v5V4a1.500 1.500 0 0 1 3 0v6V5.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-2.500 6z",
  Overseas: "M12 3a9 9 0 1 0 .01 0zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  "Uncapped Indians": "M4 16a8 8 0 0 1 16 0zM20 16h2.500M12 8V5.500",
  "Auto-filled": "M4 20L14 10M16 3v5M13.500 5.500h5M20 11v4M18 13h4",
  Squad: "M8 3L3 7l2.500 4L8 10v11h8V10l2.500 1L21 7l-5-4c-1 3-7 3-8 0z",
  close: "M6 6l12 12M18 6L6 18",
} as const;

/** The name of one icon. */
export type SquadIconName = keyof typeof ICONS;

/**
 * A drawn icon. It is decoration: the words always sit beside it.
 *
 * @param props - Which icon.
 * @returns The icon.
 */
export function SquadIcon({ name }: { name: SquadIconName }) {
  return (
    <svg className="squad-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** The part of one Squad place each slice of the wheel fills; the rest is the gap. */
const SLICE_LENGTH = 0.78;

/**
 * A wheel of one slice per Squad place, filled in each Role's colour. Decorative: the count is said beside it.
 *
 * @param props - The Cricketers in the Squad.
 * @returns The wheel.
 */
export default function SquadWheel({ squad }: { squad: readonly SquadEntry[] }) {
  const filled = ROLE_GROUPS.flatMap(({ role }) =>
    squad.filter((entry) => entry.cricketer.role === role),
  );
  const places = Array.from({ length: SQUAD_SIZE }, (_, place) => place);
  return (
    <span className="squad-wheel" aria-hidden="true">
      <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        {places.map((place) => (
          <circle
            key={place}
            cx="60"
            cy="60"
            r="50"
            pathLength={SQUAD_SIZE}
            strokeDasharray={`${SLICE_LENGTH} ${SQUAD_SIZE - SLICE_LENGTH}`}
            strokeDashoffset={-place}
            data-role={filled[place]?.cricketer.role}
            style={{ "--place": place } as CSSProperties}
          />
        ))}
      </svg>
      <b>
        {squad.length}
        <small>/{SQUAD_SIZE}</small>
      </b>
    </span>
  );
}
