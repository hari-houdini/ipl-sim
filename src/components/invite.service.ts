/**
 * Writes a Lobby code so a screen reader says each character on its own, instead of trying to read it as a word.
 *
 * @param code - The Lobby code, such as "K74Q2M".
 * @returns The characters separated by commas, such as "K, 7, 4, Q, 2, M".
 */
export function spellCode(code: string): string {
  return [...code].join(", ");
}

/**
 * Builds the link a friend opens to land on this Lobby.
 *
 * @param origin - The site's address without a path, such as "https://example.com".
 * @param code - The Lobby code.
 * @returns The full Lobby link.
 */
export function inviteLink(origin: string, code: string): string {
  return `${origin}/lobby/${code}`;
}

/**
 * Says whether the browser can open its share sheet (many desktop browsers cannot).
 *
 * @param browser - The browser's `navigator`, or something shaped like it.
 * @returns True when `share` exists.
 */
export function canShare(browser: { share?: unknown }): boolean {
  return typeof browser.share === "function";
}
