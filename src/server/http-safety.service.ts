/**
 * Adds browser safety headers to a response. The Content-Security-Policy header itself comes
 * from Astro's `security.csp` setting.
 *
 * @param response - The page's response.
 * @returns The same response with the safety headers set.
 */
export function addSafetyHeaders(response: Response): Response {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "same-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return response;
}
