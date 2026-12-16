// Server-only: never import this from a React island, or Zod ends up in the
// browser bundle.
import { z } from "zod";

/**
 * Rule for a valid session ID: exactly 43 URL-safe characters (32 random bytes encoded as
 * base64url, no padding). Used to check the cookie a visitor sends back.
 */
export const SessionId = z.base64url().length(43);

/**
 * Makes a new, unguessable session ID: the number we give each visitor so the server can
 * recognise them. It is random, so it says nothing about who they are.
 *
 * @returns 43 URL-safe characters (256 bits of randomness, base64url).
 */
export function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Name of the session cookie. The `__Host-` prefix makes browsers insist on Secure, Path=/ and no Domain. */
export const SESSION_COOKIE = "__Host-sid";

/** The small part of Astro's cookie jar that `ensureSession` needs. */
interface CookieJar {
  get(name: string): { value: string } | undefined;
  set(
    name: string,
    value: string,
    options: { httpOnly: boolean; secure: boolean; sameSite: "lax"; path: string },
  ): void;
}

/**
 * Reads the visitor's session ID from their cookies and checks it has the right shape.
 *
 * @param cookies - The visitor's cookie jar for this request.
 * @returns The session ID, or null when there is none or it looks tampered with.
 */
export function sessionOf(cookies: Pick<CookieJar, "get">): string | null {
  const parsed = SessionId.safeParse(cookies.get(SESSION_COOKIE)?.value);
  return parsed.success ? parsed.data : null;
}

/**
 * Gives a visitor a session cookie if they have none, and replaces one that looks tampered with.
 *
 * @param cookies - The visitor's cookie jar for this request.
 */
export function ensureSession(cookies: CookieJar): void {
  if (SessionId.safeParse(cookies.get(SESSION_COOKIE)?.value).success) return;
  // `__Host-` requires Secure, Path=/ and no Domain attribute.
  cookies.set(SESSION_COOKIE, newSessionId(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
  });
}
