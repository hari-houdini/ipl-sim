/**
 * Adds browser safety headers to a response. The Content-Security-Policy header itself comes
 * from Astro's `security.csp` setting.
 *
 * @param response - The page's response.
 * @returns The response with the safety headers set. A reply fetched from another Worker has read-only
 * headers, so for that case a copy is returned (the body is passed on, not read).
 */
export function addSafetyHeaders(response: Response): Response {
  let target = response;
  try {
    target.headers.set("X-Content-Type-Options", "nosniff");
  } catch {
    target = new Response(response.body, response);
    target.headers.set("X-Content-Type-Options", "nosniff");
  }
  target.headers.set("Referrer-Policy", "same-origin");
  target.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return target;
}
