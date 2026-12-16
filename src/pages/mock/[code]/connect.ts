import type { APIRoute } from "astro";
import { mockHub } from "../../../server/mock/mock-hub.service";
import { sessionOf } from "../../../server/session.service";

/** Marks this route as rendered on demand, never at build time. */
export const prerender = false;

/**
 * Gives the visitor the mock Lobby's current view: a full snapshot, or just the events after `lastSeq`.
 *
 * @param context - The Astro request context.
 * @returns JSON with the snapshot or deltas, or `{ "kind": "missing" }` for an unknown code.
 */
export const GET: APIRoute = ({ url, params, cookies }) => {
  const raw = url.searchParams.get("lastSeq");
  const lastSeq = raw === null || raw === "" ? undefined : Number(raw);
  const viewer = sessionOf(cookies);
  if (!viewer) return new Response("No session", { status: 401 });
  return Response.json(
    mockHub.connect(params.code ?? "", viewer, Number.isInteger(lastSeq) ? lastSeq : undefined),
  );
};
