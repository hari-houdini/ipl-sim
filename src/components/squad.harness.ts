import type { SquadEntry } from "../server/protocol/protocol.schema";

/** What can be changed about a made-up Squad member. */
type Changes = Partial<SquadEntry["cricketer"]> & { autoFilled?: boolean };

/**
 * Builds a Squad entry: a capped Indian Batter bought at the Auction unless told otherwise.
 *
 * @param name - The Cricketer's name.
 * @param changes - What differs from the usual.
 * @returns The entry.
 */
export function squadEntry(name: string, { autoFilled = false, ...changes }: Changes = {}) {
  return {
    cricketer: {
      id: name,
      name,
      role: "Batter",
      country: "India",
      capped: true,
      basePriceLakh: 20,
      overall: 60,
      ...changes,
    },
    priceLakh: 150,
    autoFilled,
  } satisfies SquadEntry;
}
