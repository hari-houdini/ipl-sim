// Plain data only (no schema library), so browser code may import this file at runtime.

/** The timing settings: Standard, or Relaxed (every Deadline doubled). */
export const TIMINGS = ["standard", "relaxed"] as const;

/** One timing setting. */
export type TimingName = (typeof TIMINGS)[number];

/** The stages of a Lobby, in the order the Admin moves through them. */
export const PHASES = [
  "lobby",
  "franchise-selection",
  "auction",
  "playing-xi",
  "league",
  "eliminators",
  "awards",
] as const;

/** One stage of a Lobby, such as "auction". */
export type PhaseName = (typeof PHASES)[number];

/** The words shown to people for each stage. */
export const PHASE_LABELS: Record<PhaseName, string> = {
  lobby: "Lobby",
  "franchise-selection": "Franchise selection",
  auction: "Auction",
  "playing-xi": "Playing XI",
  league: "League Phase",
  eliminators: "Eliminators",
  awards: "Awards",
};

/** A short line saying what happens in each stage, shown to people waiting for the Admin to move on. */
export const PHASE_BLURBS: Record<PhaseName, string> = {
  lobby: "Everyone gathers and gets ready.",
  "franchise-selection":
    "Everyone picks and Locks a Franchise. The first to Lock a Franchise gets it.",
  auction: "Everyone bids against each other for Cricketers to build a Squad.",
  "playing-xi": "Everyone picks eleven Cricketers, an Impact Player and the order they bat in.",
  league:
    "Every Franchise plays fourteen matches, revealed one result card at a time for everyone at once.",
  eliminators:
    "The top four Franchises play Qualifier 1, the Eliminator, Qualifier 2 and the Final, each over about twenty seconds.",
  awards:
    "The champion, the caps and the other Awards for the season, which stay readable for thirty minutes.",
};

/** How many seconds a stage's Deadline lasts on Standard timing; stages without a Deadline are left out. */
export const DEADLINE_SECONDS: Partial<Record<PhaseName, number>> = {
  "franchise-selection": 90,
  "playing-xi": 180,
};

/** Relaxed timing doubles every Deadline. */
export const RELAXED_MULTIPLIER = 2;

/** Milliseconds in a second. */
export const MS_PER_SECOND = 1000;
/** Seconds in a minute. */
export const SECONDS_PER_MINUTE = 60;
/** Seconds in half a minute. */
export const HALF_MINUTE_SECONDS = 30;
/** The last seconds of a countdown, when people are told it is nearly over. */
export const FINAL_COUNTDOWN_SECONDS = 10;
