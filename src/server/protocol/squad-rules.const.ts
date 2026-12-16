// Plain numbers only (no schema library), so browser code may import this file at runtime.

/** The fewest of each Role a finished Squad needs. */
export const ROLE_MINIMUMS = {
  Batter: 3,
  Wicketkeeper: 2,
  "All-rounder": 2,
  Bowler: 4,
} as const;
/** The most of each Role a Squad may hold (the minimums plus four flexible slots, spent in one Role). */
export const ROLE_MAXIMUMS = {
  Batter: 7,
  Wicketkeeper: 6,
  "All-rounder": 6,
  Bowler: 8,
} as const;
/** The fewest Uncapped Indian Cricketers a finished Squad needs. */
export const UNCAPPED_INDIAN_MINIMUM = 4;
/** The fewest Overseas Cricketers a finished Squad needs. */
export const OVERSEAS_MINIMUM = 4;
/** The most Overseas Cricketers a Squad may hold. */
export const OVERSEAS_MAXIMUM = 6;
/** The country that makes a Cricketer Indian; everyone else is Overseas. */
export const HOME_COUNTRY = "India";
/** The lowest Base Price any Cricketer has, in lakh. */
export const LOWEST_BASE_PRICE_LAKH = 20;
/** How many Cricketers play in a Playing XI. */
export const XI_SIZE = 11;
