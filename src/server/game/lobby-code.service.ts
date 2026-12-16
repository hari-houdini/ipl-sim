import { CODE_ALPHABET, CODE_LENGTH } from "../protocol/lobby-limits.const";

/**
 * Makes a random six-character Lobby code that passes the `LobbyCode` check.
 *
 * @returns A code such as `T3A9Z2`.
 */
export function newLobbyCode(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(CODE_LENGTH)),
    (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length],
  ).join("");
}
