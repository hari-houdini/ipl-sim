/**
 * Checks that a streaming connection comes from our own site, so another website cannot make a visitor's
 * browser open a stream to a room. Browsers always send `Origin` on a WebSocket request and on cross-site fetches.
 *
 * @param requestUrl - The address that was requested.
 * @param origin - The request's `Origin` header, or null if it has none.
 * @returns `true` when there is no Origin or it matches the requested site exactly (scheme, host and port).
 */
export function isSameOrigin(requestUrl: string, origin: string | null): boolean {
  if (origin === null) return true;
  try {
    return new URL(origin).origin === new URL(requestUrl).origin;
  } catch {
    return false;
  }
}
