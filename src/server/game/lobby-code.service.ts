/** The characters a Lobby code is made from: capitals and digits, without the look-alikes I, O, 0 and 1. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Makes a random six-character Lobby code that passes the `LobbyCode` check.
 *
 * @returns A code such as `T3A9Z2`.
 */
export function newLobbyCode(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (b) => ALPHABET[b % ALPHABET.length],
  ).join("");
}
