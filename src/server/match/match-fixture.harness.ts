import type { MatchPlayer, MatchSide, PlayerRole } from "./match.types";

/**
 * Builds one Cricketer for tests, with plain middling ratings unless told otherwise.
 *
 * @param id - The neutral id.
 * @param overrides - Any fields to change.
 * @returns The player.
 */
export function player(id: string, overrides: Partial<MatchPlayer> = {}): MatchPlayer {
  return {
    id,
    role: "Batter",
    overseas: false,
    batting: 60,
    bowling: 10,
    fielding: 60,
    consistency: 60,
    clutch: 60,
    ...overrides,
  };
}

/**
 * Builds a Cricketer of one Role whose strengths follow a single rating (batters bat, bowlers bowl, all-rounders do both).
 *
 * @param id - The neutral id.
 * @param role - Their Role.
 * @param rating - Their main strength, 0 to 100.
 * @param overseas - Whether they count as Overseas.
 * @returns The player.
 */
export function ofRole(
  id: string,
  role: PlayerRole,
  rating: number,
  overseas = false,
): MatchPlayer {
  /** Keeps a rating between 0 and 100. */
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const strengths = {
    Batter: { batting: rating, bowling: 10 },
    Wicketkeeper: { batting: clamp(rating - 5), bowling: 0 },
    "All-rounder": { batting: clamp(rating - 8), bowling: clamp(rating - 8) },
    Bowler: { batting: clamp(rating - 45), bowling: rating },
  }[role];
  return player(id, { role, overseas, ...strengths });
}

/** Options for {@link balancedSide}. */
export interface SideOptions {
  /** How many Overseas Cricketers start in the XI (default 2). */
  overseasInXi?: number;
  /** Whether the Impact Player is Overseas (default false). */
  impactOverseas?: boolean;
  /** The Impact Player's rating (default `rating + 10`, so a swap is worthwhile). */
  impactRating?: number;
}

/**
 * Builds a legal team sheet: four Batters, a Wicketkeeper, two All-rounders and four Bowlers in batting order, plus an
 * All-rounder as Impact Player. Six of the XI can bowl.
 *
 * @param code - Used in the franchise id and every player id.
 * @param rating - The side's main strength, 0 to 100.
 * @param options - Overseas counts and the Impact Player's strength.
 * @returns The team sheet.
 */
export function balancedSide(code: string, rating: number, options: SideOptions = {}): MatchSide {
  const roles: PlayerRole[] = [
    "Batter",
    "Batter",
    "Wicketkeeper",
    "Batter",
    "All-rounder",
    "All-rounder",
    "Batter",
    "Bowler",
    "Bowler",
    "Bowler",
    "Bowler",
  ];
  const overseasCount = options.overseasInXi ?? 2;
  const xi = roles.map((role, i) => ofRole(`${code}-${i + 1}`, role, rating, i < overseasCount));
  const impact = ofRole(
    `${code}-imp`,
    "All-rounder",
    options.impactRating ?? rating + 10,
    options.impactOverseas ?? false,
  );
  return { franchiseId: code, xi, impact };
}
