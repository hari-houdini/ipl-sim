import type { APIRoute } from "astro";
import { mockHub } from "../../server/mock/mock-hub.service";
import { isSameOrigin } from "../../server/same-origin.service";
import { SESSION_COOKIE } from "../../server/session.service";

/** Marks this route as rendered on demand, never at build time. */
export const prerender = false;

/**
 * Creates a mock Lobby for the visitor, who becomes its Admin.
 *
 * @param context - The Astro request context.
 * @returns JSON with the new code, or a named error (403 when the request is from another site).
 */
export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isSameOrigin(request.url, request.headers.get("origin"))) {
    return new Response("Forbidden", { status: 403 });
  }
  const body: unknown = await request.json().catch(() => null);
  return Response.json(mockHub.create(cookies.get(SESSION_COOKIE)?.value ?? "", body));
};
