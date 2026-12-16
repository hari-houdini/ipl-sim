/** Words a display name may not contain. A short, conservative starter list; extend it as the public game needs. */
export const BLOCKED_WORDS = [
  "fuck",
  "shit",
  "bitch",
  "cunt",
  "asshole",
  "bastard",
  "dickhead",
  "nigger",
  "nigga",
  "faggot",
  "whore",
  "slut",
];

/** Look-alike symbols people type in place of letters. */
const LOOK_ALIKES: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
};

/** Blocked words at least this long are caught even inside a longer word or spread over punctuation; shorter ones only as a whole word (so a place name such as Scunthorpe is fine). */
export const SUBSTRING_MIN_LENGTH = 5;

/**
 * Checks a display name against the blocked words. It lower-cases the name and swaps look-alike symbols for letters
 * (so `sh1t` and `b!tch` are caught). Short blocked words must be a whole word; longer ones are also caught inside
 * other words or with punctuation between letters (`a$$hole`).
 *
 * @param name - The display name a Participant typed.
 * @returns True when the name is fine to show to everyone.
 */
export function isNameAllowed(name: string): boolean {
  const mapped = [...name.toLowerCase()]
    .map((character) => LOOK_ALIKES[character] ?? character)
    .join("");
  const words = mapped.split(/[^a-z]+/);
  const squashed = mapped.replace(/[^a-z]/g, "");
  return !BLOCKED_WORDS.some((blocked) =>
    blocked.length >= SUBSTRING_MIN_LENGTH ? squashed.includes(blocked) : words.includes(blocked),
  );
}
