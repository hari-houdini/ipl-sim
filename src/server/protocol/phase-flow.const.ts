// Plain data only (no schema library), so browser code may import this file at runtime.

/** The stages of a Lobby, in the order the Admin moves through them. */
export const PHASES = ["lobby", "franchise-selection", "auction"] as const;

/** One stage of a Lobby, such as "auction". */
export type PhaseName = (typeof PHASES)[number];

/** The words shown to people for each stage. */
export const PHASE_LABELS: Record<PhaseName, string> = {
  lobby: "Lobby",
  "franchise-selection": "Franchise selection",
  auction: "Auction",
};

/** A short line saying what happens in each stage, shown to people waiting for the Admin to move on. */
export const PHASE_BLURBS: Record<PhaseName, string> = {
  lobby: "Everyone gathers and gets ready.",
  "franchise-selection":
    "Everyone picks and Locks a Franchise. The first to Lock a Franchise gets it.",
  auction: "Everyone bids against each other for Cricketers to build a Squad.",
};

/** How many seconds a stage's Deadline lasts on Standard timing; stages without a Deadline are left out. */
export const DEADLINE_SECONDS: Partial<Record<PhaseName, number>> = {
  "franchise-selection": 90,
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

/**
 * The stage that follows this one.
 *
 * @param phase - The current stage.
 * @returns The next stage, or null when this is the last one built so far.
 */
export function nextPhase(phase: PhaseName): PhaseName | null {
  return PHASES[PHASES.indexOf(phase) + 1] ?? null;
}

/**
 * How long a stage's Deadline lasts for a timing setting.
 *
 * @param phase - The stage.
 * @param timing - Standard, or Relaxed (every Deadline doubled).
 * @returns The Deadline in seconds, or null when the stage has no Deadline.
 */
export function deadlineSeconds(phase: PhaseName, timing: "standard" | "relaxed"): number | null {
  const base = DEADLINE_SECONDS[phase];
  if (base === undefined) return null;
  return timing === "relaxed" ? base * RELAXED_MULTIPLIER : base;
}
