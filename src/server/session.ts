// Server-only: never import this from a React island, or Zod ends up in the
// browser bundle.
import { z } from "zod";

/**
 * Rule for a valid session ID: exactly 43 URL-safe characters (32 random bytes encoded as
 * base64url, no padding). Used to check the cookie a visitor sends back.
 *
 * @type {import("zod").ZodType<string>}
 */
export const SessionId = z.base64url().length(43);

/**
 * Makes a new, unguessable session ID: the number we give each visitor so the server can
 * recognise them. It is random, so it says nothing about who they are.
 *
 * @returns {string} 43 URL-safe characters (256 bits of randomness, base64url).
 */
export function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
