/** Overs in a Match innings. */
export const MATCH_OVERS = 20;
/** Legal balls in an over. */
export const BALLS_PER_OVER = 6;
/** Wickets that end a Match innings. */
export const MATCH_WICKETS = 10;
/** The most overs one bowler may bowl in a Match innings. */
export const MAX_OVERS_PER_BOWLER = 4;
/** Legal balls in a super over (one over). */
export const SUPER_OVER_BALLS = 6;
/** Wickets that end a super-over innings. */
export const SUPER_OVER_WICKETS = 2;
/** How many super overs are played before a seeded coin settles a Match that is still level (see ADR 0008). */
export const MAX_SUPER_OVERS = 5;

/** A Cricketer with at least this bowling rating counts as a bowling option. */
export const BOWLING_OPTION_MIN = 40;
/** The fewest bowling options an XI must have. */
export const MIN_BOWLING_OPTIONS = 5;
/** The most Overseas Cricketers an XI may hold, before and after any Impact swap. */
export const MAX_OVERSEAS = 4;
/** The first over (counting from 0) at which an Impact Player may come on. */
export const IMPACT_FROM_OVER = 10;
/** How much better (batting plus bowling) the Impact Player must be than the one leaving. */
export const IMPACT_MARGIN = 5;

/** How far a player's form can move their ratings at most, for a player of zero consistency. */
export const FORM_SPREAD = 0.14;
/** How much a flat pitch helps batters (added to the batter-over-bowler edge). */
export const FLAT_PITCH_BIAS = 0.05;
/** How much a pace or spin pitch hurts batters (subtracted). */
export const TURNING_PITCH_BIAS = 0.04;
/** The size of the hidden random wobble in a pitch, either way. */
export const PITCH_JITTER = 0.03;
/** A small edge for the home side at its own ground. */
export const HOME_EDGE = 0.008;
/** The chance a toss winner chooses to field on a pitch that is not spinning. */
export const FIELD_FIRST_CHANCE = 0.65;
/** The chance a toss winner chooses to field on a spinning pitch. */
export const FIELD_FIRST_CHANCE_SPIN = 0.4;

/** The chance a delivery is a wide. */
export const WIDE_CHANCE = 0.025;
/** The chance a delivery is a no-ball. */
export const NO_BALL_CHANCE = 0.008;
/** The most the batter-over-bowler edge can swing the odds either way. */
export const MAX_EDGE = 0.85;
/** How strongly a rating gap turns into better or worse odds. Lower means more upsets; tuned so a 20-point gap wins most, not all, matches. */
export const EDGE_SENSITIVITY = 0.4;
/** The first over (counting from 0) of the death overs, when boundaries and wickets come faster. */
export const DEATH_FROM_OVER = 16;
/** Overs (counting from 0) before this one are the powerplay. */
export const POWERPLAY_OVERS = 6;
/** Players in a Playing XI. */
export const XI_SIZE = 11;
/** The two batters who open an innings and so are already in when the first ball is bowled. */
export const OPENERS = 2;
/** Chance a run-out takes the non-striker rather than the striker. */
export const RUN_OUT_NON_STRIKER_CHANCE = 0.3;
/** Runs added by a wide or a no-ball. */
export const EXTRA_RUNS = 1;
/** Clutch rating that counts as average; above it helps a batter late in an innings, below it hurts. */
export const CLUTCH_NEUTRAL = 50;
/** How much each clutch point above or below average adds to a batter's rating in the death overs and super overs. */
export const CLUTCH_WEIGHT = 0.15;
/** The runs per over a chase needs before the pressure starts to bite. */
export const PAR_RUN_RATE = 8;
/** The least pressure a chase can feel (an easy chase). */
export const PRESSURE_MIN = -0.3;
/** The most pressure a chase can feel (a steep chase). */
export const PRESSURE_MAX = 0.8;
/** Fielding rating that counts as average for the fielding side. */
export const FIELDING_NEUTRAL = 60;
/** Weight every fielder gets when picking who takes a catch or run-out, before their fielding rating. */
export const FIELDER_BASE_WEIGHT = 10;
/** Extra weight a Wicketkeeper gets when picking who takes a catch or run-out. */
export const KEEPER_FIELDER_BONUS = 15;
/** How many rating points of luck the greedy bowler choice adds, so the same bowler is not always picked. */
export const BOWLER_CHOICE_NOISE = 15;
