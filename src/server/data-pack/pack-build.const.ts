// Plain data only. Every number the pack builder uses, with what it means, so the ratings are reproducible and reviewable.
import type { CountryOverride } from "./pack-build.schema";

/** How many of the most recent IPL seasons count towards ratings. */
export const RECENT_SEASONS = 10;
/** A player needs at least this many matches in those seasons to be considered. */
export const MIN_MATCHES = 5;
/** The pool is filled up to this many Cricketers (ten Squads of fifteen, plus a bench of choices). */
export const TARGET_POOL_SIZE = 240;
/** Stumpings needed to count as a Wicketkeeper (Cricsheet has no keeper flag, so stumpings are the evidence). */
export const MIN_STUMPINGS = 2;
/** Legal balls bowled (over the recent seasons) needed to count as bowling at all: 20 overs. */
export const MIN_BOWLER_BALLS = 120;
/** Balls faced and balls bowled both needed to count as an All-rounder: 50 overs batting, 40 overs bowling. */
export const ALLROUNDER_BALLS_FACED = 150;
/** See `ALLROUNDER_BALLS_FACED`. */
export const ALLROUNDER_BALLS_BOWLED = 120;
/** Balls faced needed before batting is rated at all. */
export const MIN_BALLS_FACED = 30;
/** Balls bowled needed before bowling is rated at all: 8 overs. */
export const MIN_BALLS_BOWLED = 48;
/** Balls faced at which a batting score is fully trusted; below it the score is scaled down in proportion, so a hot start does not outrank a long career. */
export const FULL_TRUST_BALLS_FACED = 1000;
/** Balls bowled at which a bowling score is fully trusted (see `FULL_TRUST_BALLS_FACED`): 100 overs. */
export const FULL_TRUST_BALLS_BOWLED = 600;
/** National sides that are not a country; players who only appear for them keep the default country. */
export const NOT_A_COUNTRY: readonly string[] = ["ICC World XI", "Asia XI", "Africa XI"];
/** Balls in the "death overs" sample needed before clutch is rated. */
export const MIN_DEATH_BALLS = 12;
/** The death overs start at this over (counting from 0), so overs 16 to 20. */
export const DEATH_OVERS_START = 15;
/** Balls in an over, used to turn balls into overs. */
export const BALLS_PER_OVER = 6;
/** Balls in a four-over spell, used to turn wickets into a rate. */
export const BALLS_PER_SPELL = 24;
/** An innings of at least this many runs counts as "solid" for consistency. */
export const SOLID_INNINGS_RUNS = 20;
/** Percent, to turn a ratio into a score. */
export const PERCENT = 100;

/** How batting is scored: an average per innings and a strike rate, each stretched to 0 to 1. */
export const BATTING = {
  averageWeight: 0.6,
  strikeRateWeight: 0.4,
  /** An average of this many runs an innings scores full marks. */
  topAverage: 40,
  /** A strike rate at or below this scores nothing. */
  strikeRateFloor: 100,
  /** The strike rate range above the floor that earns the rest of the marks. */
  strikeRateSpan: 100,
} as const;

/** How bowling is scored: wickets per four overs and economy, each stretched to 0 to 1. */
export const BOWLING = {
  wicketWeight: 0.5,
  economyWeight: 0.5,
  /** Two wickets every four overs scores full marks. */
  topWicketsPerSpell: 2,
  /** An economy at or above this scores nothing. */
  worstEconomy: 12,
  /** The economy range below the worst that earns the marks. */
  economySpan: 6,
} as const;

/** Clutch looks at the death overs: batting strike rate or bowling economy. */
export const CLUTCH = {
  strikeRateFloor: 120,
  strikeRateSpan: 80,
  worstEconomy: 14,
  economySpan: 6,
  /** The rating when there is not enough death-over data. */
  neutral: 0.5,
} as const;

/** One fielding action a match (catch, stumping or run-out) scores full marks. */
export const TOP_FIELDING_PER_MATCH = 1;
/** A Wicketkeeper's rating is mostly batting, with some fielding. */
export const KEEPER_BATTING_SHARE = 0.8;
/** The lowest a hidden skill can be, so nobody is a total zero in the simulation. */
export const HIDDEN_FLOOR = 5;

/** The visible overall rating runs from this ... */
export const OVERALL_FLOOR = 40;
/** ... to this. */
export const OVERALL_CEILING = 99;

/** Base Price tiers by overall rating: the first row whose minimum the rating reaches. Best first. */
export const BASE_PRICE_BY_RATING: readonly { minOverall: number; lakh: number }[] = [
  { minOverall: 90, lakh: 200 },
  { minOverall: 85, lakh: 150 },
  { minOverall: 78, lakh: 100 },
  { minOverall: 70, lakh: 75 },
  { minOverall: 60, lakh: 50 },
  { minOverall: 50, lakh: 30 },
  { minOverall: 0, lakh: 20 },
];

/** Extra Uncapped Indians to pick beyond the minimum, so the Auction has some choice and can still fill every Squad. */
export const UNCAPPED_INDIAN_SPARE = 10;
/** Digits in a Franchise or venue id such as f-01. */
export const SHORT_ID_DIGITS = 2;
/** Digits in a Cricketer id such as c-001. */
export const CRICKETER_ID_DIGITS = 3;
/** Digits at the start of a season label such as "2020/21" that make the year. */
export const YEAR_DIGITS = 4;
/** An All-rounder's ranking is an even blend of batting and bowling. */
export const ALLROUNDER_BATTING_SHARE = 0.5;

/**
 * Nationalities entered by hand, by Cricsheet registry id. Cricsheet's international downloads hold no Afghanistan
 * matches, so these capped Afghan players would otherwise be mistaken for Uncapped Indians. This is a public fact about
 * each person, not data from any source.
 */
export const COUNTRY_OVERRIDES: Readonly<Record<string, CountryOverride>> = {
  "5f547c8b": { country: "Afghanistan", capped: true }, // Rashid Khan
  "7d92277a": { country: "Afghanistan", capped: true }, // Mujeeb Ur Rahman
  e9c7f0d0: { country: "Afghanistan", capped: true }, // Fazalhaq Farooqi
  "62af8546": { country: "Afghanistan", capped: true }, // Mohammad Nabi
  efc04be7: { country: "Afghanistan", capped: true }, // Noor Ahmad
  "0bacade8": { country: "Afghanistan", capped: true }, // Rahmanullah Gurbaz
  "8f6dd463": { country: "Afghanistan", capped: true }, // Azmatullah Omarzai
  "9f77963a": { country: "Afghanistan", capped: true }, // Gulbadin Naib
  "9ca68676": { country: "Afghanistan", capped: true }, // AM Ghazanfar
  c0c411cb: { country: "Afghanistan", capped: true }, // Naveen-ul-Haq
  "62175638": { country: "Afghanistan", capped: true }, // Karim Janat
};

/** The country given to a player who never played an international: IPL players without one are almost all Indian. */
export const DEFAULT_COUNTRY = "India";

/** Dismissals that count as the bowler's wickets. */
export const BOWLER_WICKETS: readonly string[] = [
  "bowled",
  "caught",
  "lbw",
  "stumped",
  "caught and bowled",
  "hit wicket",
];
/** Dismissals where the fielders named get credit for a fielding action. */
export const FIELDING_DISMISSALS: readonly string[] = ["caught", "stumped", "run out"];
