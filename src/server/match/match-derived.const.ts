/** Innings that make up the Match itself; later innings are super overs and do not count towards statistics. */
export const MATCH_INNINGS = 2;
/** Runs off the bat that make a four. */
export const FOUR_RUNS = 4;
/** Runs off the bat that make a six. */
export const SIX_RUNS = 6;
/** Strike rate is runs per this many balls. */
export const STRIKE_RATE_BALLS = 100;
/** A batter's score is announced each time it passes a multiple of this (fifty, hundred, and so on). */
export const MILESTONE_STEP = 50;
/** The most milestones the condensed event list shows. */
export const CONDENSED_MILESTONES = 3;
/** The most wickets the condensed event list shows. */
export const CONDENSED_WICKETS = 5;
/** How many events besides the result the condensed list aims for (about sixteen in all). */
export const CONDENSED_STORY_EVENTS = 15;
/** How much a wicket adds to the interest of the over it fell in, in runs. */
export const WICKET_OVER_BONUS = 8;
/** Stands for "no over has started yet" while replaying an innings. */
export const NO_OVER_YET = -1;
