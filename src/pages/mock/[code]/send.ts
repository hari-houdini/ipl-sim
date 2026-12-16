import type { APIRoute } from "astro";
import { mockHub } from "../../../server/mock/mock-hub.service";
import { isSameOrigin } from "../../../server/same-origin.service";
import { SESSION_COOKIE } from "../../../server/session.service";

/** Marks this route as rendered on demand, never at build time. */
export const prerender = false;

/**
 * Sends one Lobby command (join, remove, advance and so on) for the visitor to the mock Lobby with this code.
 *
 * @param context - The Astro request context.
 * @returns JSON with the command's result (403 when the request is from another site).
 */
export const POST: APIRoute = async ({ request, params, cookies }) => {
  if (!isSameOrigin(request.url, request.headers.get("origin"))) {
    return new Response("Forbidden", { status: 403 });
  }
  const body: unknown = await request.json().catch(() => null);
  const viewer = cookies.get(SESSION_COOKIE)?.value ?? "";
  return Response.json(mockHub.send(params.code ?? "", viewer, body));
};
