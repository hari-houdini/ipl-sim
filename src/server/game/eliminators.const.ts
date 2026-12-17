/** How many Franchises reach the Eliminators. */
export const QUALIFIERS = 4;

/** How long one Eliminators match streams its condensed events, in milliseconds. */
export const ELIMINATOR_MATCH_MS = 20_000;

/** The four Eliminators matches in the order they are played, as stage names. */
export const ELIMINATOR_STAGES = ["qualifier-1", "eliminator", "qualifier-2", "final"] as const;
