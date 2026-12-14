import { defineMiddleware } from "astro:middleware";
import { newSessionId, SessionId } from "./server/session.service";

/** Name of the session cookie. The `__Host-` prefix makes browsers insist on Secure, Path=/ and no Domain. */
const SESSION_COOKIE = "__Host-sid";
/**
 * Runs before every page. Gives new visitors a session cookie (and replaces a tampered one),
 * then adds browser safety headers to the response.
 *
 * @param context - The incoming request, including its cookies.
 * @param next - Hands the request on to the page and returns its response.
 * @returns The page's response with the safety headers added.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const existing = context.cookies.get(SESSION_COOKIE)?.value;
  if (!SessionId.safeParse(existing).success) {
    // `__Host-` requires Secure, Path=/ and no Domain attribute.
    context.cookies.set(SESSION_COOKIE, newSessionId(), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  }
  const response = await next();
  // The Content-Security-Policy header itself comes from Astro's `security.csp`.
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "same-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return response;
});
