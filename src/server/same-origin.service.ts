/**
 * Checks that a streaming connection comes from our own site, so another website cannot make a visitor's
 * browser open a stream to a room. Browsers always send `Origin` on a WebSocket request and on cross-site fetches.
 *
 * @param requestUrl - The address that was requested.
 * @param origin - The request's `Origin` header, or null if it has none.
 * @param options - `originRequired` refuses a request with no Origin (use it for WebSocket upgrades).
 * @returns `true` when the Origin matches the requested site exactly (scheme, host and port), or is absent and not required.
 */
export function isSameOrigin(
  requestUrl: string,
  origin: string | null,
  options: { originRequired?: boolean } = {},
): boolean {
  if (origin === null) return !options.originRequired;
  try {
    return new URL(origin).origin === new URL(requestUrl).origin;
  } catch {
    return false;
  }
}
