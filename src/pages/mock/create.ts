import type { APIRoute } from "astro";
import { mockHub } from "../../server/mock/mock-hub.service";
import { isSameOrigin } from "../../server/same-origin.service";
import { sessionOf } from "../../server/session.service";

/** Marks this route as rendered on demand, never at build time. */
export const prerender = false;

/**
 * Creates a mock Lobby for the visitor, who becomes its Admin.
 *
 * @param context - The Astro request context.
 * @returns JSON with the new code, or a named error (403 when the request has no Origin or comes from another site, 401 without a session).
 */
export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isSameOrigin(request.url, request.headers.get("origin"), { originRequired: true })) {
    return new Response("Forbidden", { status: 403 });
  }
  const viewer = sessionOf(cookies);
  if (!viewer) return new Response("No session", { status: 401 });
  const body: unknown = await request.json().catch(() => null);
  return Response.json(mockHub.create(viewer, body));
};
