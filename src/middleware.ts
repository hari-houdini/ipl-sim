import { defineMiddleware } from "astro:middleware";

const SESSION_COOKIE = "__Host-sid";
// 32 random bytes, base64url without padding.
const SESSION_ID = /^[A-Za-z0-9_-]{43}$/;

function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const onRequest = defineMiddleware(async (context, next) => {
  const existing = context.cookies.get(SESSION_COOKIE)?.value;
  if (!existing || !SESSION_ID.test(existing)) {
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
