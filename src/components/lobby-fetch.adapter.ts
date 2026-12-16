import type { CreateResult } from "../server/mock/mock-hub.adapter";
import type { CommandResult } from "../server/protocol/protocol.schema";
import type { ConnectReply, LobbyTransport } from "./lobby-transport.types";

/** The shape of `fetch` the transport needs; tests pass a pretend one. */
type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * Reads a JSON reply, treating any error status as a failure so the screen shows "could not reach the game".
 *
 * @param response - The server's reply.
 * @returns The parsed JSON body, typed as the reply the caller expects.
 * @throws Error when the status is not a success.
 */
async function readJson<Reply>(response: Response): Promise<Reply> {
  if (!response.ok) throw new Error(`The game answered ${response.status}`);
  // Our own server sends this, and the browser has no schema library, so the shape is trusted rather than parsed.
  return (await response.json()) as Reply;
}

/**
 * The browser's way of reaching the scripted mock game: plain `fetch` calls to the `/mock/...` routes. The session
 * cookie tells the server who is asking. No schema library is used here, so none ships to the browser.
 *
 * @param fetcher - The `fetch` function to use (the browser's by default).
 * @returns A transport for the screens.
 */
export function fetchTransport(fetcher: Fetcher = (url, init) => fetch(url, init)): LobbyTransport {
  /**
   * Posts a JSON body.
   *
   * @param url - The route.
   * @param body - What to send.
   * @returns The parsed reply.
   */
  const post = <Reply>(url: string, body: unknown) =>
    fetcher(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).then((response) => readJson<Reply>(response));
  return {
    create: (input) => post<CreateResult>("/mock/create", input),
    send: (code, command) => post<CommandResult>(`/mock/${code}/send`, command),
    connect: (code, lastSeq) =>
      fetcher(`/mock/${code}/connect${lastSeq === undefined ? "" : `?lastSeq=${lastSeq}`}`).then(
        (response) => readJson<ConnectReply>(response),
      ),
  };
}
