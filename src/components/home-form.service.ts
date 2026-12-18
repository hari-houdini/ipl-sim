import { CODE_ALPHABET, CODE_LENGTH, NAME_MAX } from "../server/protocol/lobby-limits.const";
import type { FriendlyMessage } from "./lobby-error-message.service";

/** The two fields a mistake can be tied to. */
export type FieldName = "code" | "name";

/** The mistakes found on a form, each tied to the field to fix. A field that is fine is absent. */
export interface FieldProblems {
  /** What is wrong with the Lobby code, if anything. */
  code?: FriendlyMessage;
  /** What is wrong with the display name, if anything. */
  name?: FriendlyMessage;
}

/** What a Lobby code looks like: the right number of characters, all from the code alphabet. */
const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);
/** The fields in the order they appear on the Join form, so the first one to fix is the first one reached. */
const FIELD_ORDER: readonly FieldName[] = ["code", "name"];
/** What the screen says when no display name was typed. */
const NAME_NEEDED: FriendlyMessage = {
  problem: "Enter a display name.",
  action: `Use 1 to ${NAME_MAX} characters.`,
};
/** What the screen says when the typed code cannot be a Lobby code. */
const CODE_BAD: FriendlyMessage = {
  problem: "That code does not look right.",
  action: "A Lobby code is six letters and numbers, such as T3A9Z2.",
};

/**
 * Turns what was typed into a Lobby code: capitals, which is the only case codes use.
 *
 * @param raw - What the person typed.
 * @returns The same text in capitals.
 */
export function cleanCode(raw: string): string {
  return raw.toUpperCase();
}

/**
 * Checks the Create form before anything is sent.
 *
 * @param name - The display name as typed.
 * @returns The mistakes found, or an empty object when the form is fine.
 */
export function checkCreate(name: string): FieldProblems {
  return name.trim() ? {} : { name: NAME_NEEDED };
}

/**
 * Checks the Join form before anything is sent, so a code that cannot be right never reaches the server.
 *
 * @param code - The Lobby code as typed.
 * @param name - The display name as typed.
 * @returns The mistakes found, or an empty object when the form is fine.
 */
export function checkJoin(code: string, name: string): FieldProblems {
  const problems: FieldProblems = {};
  if (!CODE_PATTERN.test(cleanCode(code.trim()))) problems.code = CODE_BAD;
  if (!name.trim()) problems.name = NAME_NEEDED;
  return problems;
}

/**
 * Picks the field that should take focus after a failed submit.
 *
 * @param problems - The mistakes found.
 * @returns The first field, in on-screen order, that needs fixing, or null when there is none.
 */
export function firstToFix(problems: FieldProblems): FieldName | null {
  return FIELD_ORDER.find((field) => problems[field]) ?? null;
}
