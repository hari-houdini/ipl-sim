import type { Side } from "./match.types";

/**
 * Gives the other side of a Match.
 *
 * @param side - Home or away.
 * @returns The opposite side.
 */
export function otherSide(side: Side): Side {
  return side === "home" ? "away" : "home";
}

/**
 * Looks something up that must exist.
 *
 * @param value - The thing found, or undefined.
 * @returns The thing.
 * @throws When it is missing, which means the engine has a bug.
 */
export function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("match engine invariant broken");
  return value;
}
