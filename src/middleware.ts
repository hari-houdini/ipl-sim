import { defineMiddleware } from "astro:middleware";
import { addSafetyHeaders } from "./server/http-safety.service";
import { ensureSession } from "./server/session.service";

/**
 * Runs before every page. Gives new visitors a session cookie (and replaces a tampered one),
 * then adds browser safety headers to the response. The logic lives in tested services; this
 * file only connects them to Astro.
 *
 * @param context - The incoming request, including its cookies.
 * @param next - Hands the request on to the page and returns its response.
 * @returns The page's response with the safety headers added.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  ensureSession(context.cookies);
  return addSafetyHeaders(await next());
});
