import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { LobbyCode, ROOM_ACTIONS } from "../../../server/game/room-command.schema";
import { isSameOrigin } from "../../../server/same-origin.service";

/** Marks this route as rendered on demand, never at build time. */
export const prerender = false;

/** The actions a browser may ask a room for. */
const ACTIONS = new Set<string>(ROOM_ACTIONS);

/**
 * The streaming doorway: checks the Lobby code and the request's origin, then hands the request to the
 * game Worker through the service binding (it has no public address). The reply, including a live stream
 * or an upgraded WebSocket, is passed straight back to the browser.
 *
 * @param context - The Astro request context.
 * @returns The game Worker's reply, or 403 or 404 when the request is refused.
 */
const forward: APIRoute = ({ request, params }) => {
  if (!LobbyCode.safeParse(params.code).success || !ACTIONS.has(params.action ?? "")) {
    return new Response("Not found", { status: 404 });
  }
  // A browser always sends Origin on a WebSocket upgrade, so one without it is refused.
  const originRequired = params.action === "ws";
  if (!isSameOrigin(request.url, request.headers.get("origin"), { originRequired })) {
    return new Response("Forbidden", { status: 403 });
  }
  return env.GAME.fetch(request);
};

/** Streams and reads go through the doorway. */
export const GET = forward;
/** Commands go through the doorway. */
export const POST = forward;
