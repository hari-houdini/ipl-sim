// Plain numbers only (no schema library), so browser code may import this file at runtime.

/** The longest display name the game accepts. */
export const NAME_MAX = 24;
/** The length of a Lobby code. */
export const CODE_LENGTH = 6;
/** The most human Participants one Lobby holds. */
export const MAX_PARTICIPANTS = 10;
/** The characters a Lobby code is made from: capitals and digits, without the look-alikes I, O, 0 and 1. */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** How long, in milliseconds, someone may be away (a refresh or a dead zone) before a Bot takes over their place. */
export const RECONNECT_GRACE_MS = 60_000;
/** How long, in milliseconds, the Lobby stays readable after the Awards before it ends. */
export const AWARDS_READ_ONLY_MS = 30 * 60_000;
/** How recently, in milliseconds, someone must have been heard from to count as present (for a skip vote). Shorter than the grace period before a Bot takes over. */
export const PRESENT_WITHIN_MS = 15_000;
