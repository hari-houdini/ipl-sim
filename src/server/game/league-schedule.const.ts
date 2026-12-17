/** How many Franchises take part in the League Phase. */
export const LEAGUE_FRANCHISES = 10;
/** How many matches each Franchise plays in the League Phase. */
export const LEAGUE_MATCHES_PER_FRANCHISE = 14;
/** How many matches the whole League Phase has: every match has two Franchises. */
export const LEAGUE_MATCHES = (LEAGUE_FRANCHISES * LEAGUE_MATCHES_PER_FRANCHISE) / 2;
/** Opponents this many places along the ring are played twice: once at each ground. */
export const TWO_LEG_OFFSETS = [1, 2] as const;
/** Opponents this many places along the ring are played once: at home against the one ahead, away against the one behind. */
export const ONE_LEG_OFFSETS = [3, 4] as const;
/** The opponent exactly opposite on the ring is played twice, once at each ground. */
export const OPPOSITE_OFFSET = LEAGUE_FRANCHISES / 2;
/** The shortest wait before the next result card is revealed, in milliseconds. */
export const MIN_REVEAL_GAP_MS = 2000;
/** The longest wait before the next result card is revealed, in milliseconds. */
export const MAX_REVEAL_GAP_MS = 3000;
