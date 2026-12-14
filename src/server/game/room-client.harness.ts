import { BASE } from "../../../tests/test-server.config";
import { newLobbyCode } from "./lobby-code.service";

/** One message from a stream: the delta number, the kind of message and its JSON body. */
export interface Msg {
  /** The delta number (a snapshot carries the room's newest number). */
  seq: number;
  /** `delta` or `snapshot`. */
  event: string;
  /** The message body. */
  data: Record<string, unknown>;
  /** When it arrived at the test, in milliseconds since 1970. */
  at: number;
}

/** What the spike's diagnostic endpoint reports about a room. */
export interface RoomState {
  /** How many times the room has woken up from storage (1 on its first run). */
  boots: number;
  /** The newest delta number. */
  head: number;
  /** The open Lot's clock, or null. */
  lot: { deadline: number } | null;
  /** The saved state of the seeded random stream. */
  rng: number;
  /** SQLite rows written since the room last woke up. */
  rowsWrittenSinceBoot: number;
  /** Server-sent-event streams currently open. */
  openStreams: number;
  /** WebSockets currently open. */
  sockets: number;
  /** The server clock, in milliseconds since 1970. */
  serverNow: number;
}

/** A live connection a test can wait on and close. */
export interface Stream {
  /** Everything received so far, in arrival order. */
  msgs: Msg[];
  /** Waits until at least `n` messages have arrived (or throws after `ms`). */
  until(n: number, ms?: number): Promise<Msg[]>;
  /** Waits for the first message of a given delta type. */
  untilType(type: string, ms?: number): Promise<Msg>;
  /** Closes the connection. */
  close(): void;
}

/** Makes a fresh random Lobby code, so each test gets its own room. */
export const newCode = newLobbyCode;

/**
 * Sends a command to a room through the web Worker.
 *
 * @param code - The Lobby code.
 * @param action - `open` or `bid`.
 * @param body - The command's JSON body.
 * @returns The response.
 */
export const post = (code: string, action: string, body: unknown = {}) =>
  fetch(`${BASE}/lobby/${code}/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

/**
 * Waits for a condition to hold.
 *
 * @param check - Returns the value once ready, or undefined to keep waiting.
 * @param ms - How long to wait before giving up.
 * @returns The ready value.
 */
async function waitFor<T>(check: () => T | undefined, ms: number): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = check();
    if (v !== undefined) return v;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error("timed out waiting for the stream");
}

/**
 * Opens a server-sent-events stream to a room and collects what arrives.
 *
 * @param code - The Lobby code.
 * @param resume - The last delta number already seen, sent as `Last-Event-ID`.
 * @returns The live stream handle.
 */
export function sse(code: string, resume?: number): Stream {
  const ctl = new AbortController();
  const msgs: Msg[] = [];
  const headers: Record<string, string> = {};
  if (resume !== undefined) headers["last-event-id"] = String(resume);
  (async () => {
    const res = await fetch(`${BASE}/lobby/${code}/events`, { headers, signal: ctl.signal });
    if (!res.body) return;
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buf += dec.decode(value, { stream: true });
      let i = buf.indexOf("\n\n");
      while (i !== -1) {
        const block = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const get = (k: string) =>
          block
            .split("\n")
            .find((l) => l.startsWith(`${k}: `))
            ?.slice(k.length + 2);
        const data = get("data");
        if (data) {
          msgs.push({
            seq: Number(get("id")),
            event: get("event") ?? "message",
            data: JSON.parse(data),
            at: Date.now(),
          });
        }
        i = buf.indexOf("\n\n");
      }
    }
  })().catch(() => {});
  return wrap(msgs, () => ctl.abort());
}

/**
 * Opens a WebSocket to a room and collects what arrives.
 *
 * @param code - The Lobby code.
 * @param resume - The last delta number already seen, sent as `lastSeq`.
 * @returns The live stream handle.
 */
export function ws(code: string, resume?: number): Stream {
  const url = `${BASE.replace("http", "ws")}/lobby/${code}/ws${resume === undefined ? "" : `?lastSeq=${resume}`}`;
  const sock = new WebSocket(url);
  const msgs: Msg[] = [];
  sock.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    msgs.push({ seq: m.seq, event: m.event, data: m.data, at: Date.now() });
  };
  return wrap(msgs, () => sock.close());
}

/**
 * Adds the waiting helpers to a message list.
 *
 * @param msgs - The list the connection appends to.
 * @param close - Closes the connection.
 * @returns The stream handle.
 */
function wrap(msgs: Msg[], close: () => void): Stream {
  return {
    msgs,
    close,
    until: (n, ms = 5000) => waitFor(() => (msgs.length >= n ? msgs : undefined), ms),
    untilType: (type, ms = 5000) => waitFor(() => msgs.find((m) => m.data.type === type), ms),
  };
}

/**
 * Reads the room's diagnostic state (a spike-only endpoint).
 *
 * @param code - The Lobby code.
 * @returns The state JSON.
 */
export const state = async (code: string) =>
  (await fetch(`${BASE}/lobby/${code}/state`)).json() as Promise<RoomState>;
