import { defineMiddleware } from "astro:middleware";
import { newSessionId, SessionId } from "./server/session";

const SESSION_COOKIE = "__Host-sid";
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
