import { DurableObject } from "cloudflare:workers";
import {
  bidDelta,
  type Lot,
  lotEndedDelta,
  lotOpenedDelta,
  openLot,
  placeBid,
} from "./lot-timer.engine";
import { planResume } from "./resume.engine";
import { COMMAND_ACTIONS, parseRoomCommand } from "./room-command.schema";
import { nextRandom, seedFromText } from "./seeded-random.engine";
import { type Frame, sseFrame, wsFrame } from "./stream-frame.service";

/** What a room must remember to rebuild itself: the open Lot, how many Lots it has opened, and its random state. */
interface SavedState {
  lot: Lot | null;
  lotCount: number;
  rng: number;
}

/** What one connected browser gets: server-sent events or a WebSocket. */
type Sink = (frame: Frame) => void;

/**
 * Builds a JSON reply.
 *
 * @param body - What to send.
 * @param status - The HTTP status, 200 unless given.
 * @returns The response.
 */
const json = (body: unknown, status = 200) => Response.json(body, { status });

/**
 * One Lobby's room (spike version). "Room" is the technical name for the Durable Object that holds one
 * Lobby's state (ADR 0005); the domain term stays Lobby. It keeps numbered deltas in its own SQLite,
 * streams them to browsers over server-sent events and WebSockets, runs one Lot countdown from a single
 * alarm, and rebuilds itself from storage after it is evicted. Spike code: the real game core replaces
 * the commands later.
 */
export class GameRoom extends DurableObject {
  private head = 0;
  private lot: Lot | null = null;
  private rng = 0;
  private boots = 0;
  private rowsWritten = 0;
  private lotCount = 0;
  private readonly streams = new Set<Sink>();

  /**
   * Creates the tables on first use, reloads the saved Lot, random state and delta count, and makes sure
   * an open Lot still has its alarm.
   *
   * @param ctx - The Durable Object's state and storage.
   * @param env - The Worker's bindings (unused by the room).
   * @throws When the room was not reached by name, since its Lobby code is its seed.
   */
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.run(
        "CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY, body TEXT NOT NULL, state TEXT NOT NULL)",
      );
      this.run("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
      // The room's state is saved with every delta, so the newest delta holds everything needed to rebuild.
      const last = this.sql("SELECT seq, state FROM events ORDER BY seq DESC LIMIT 1").toArray()[0];
      const name = ctx.id.name;
      if (!name) throw new Error("a room must be reached by name (its Lobby code)");
      const saved: SavedState = last
        ? JSON.parse(last.state as string)
        : { lot: null, lotCount: 0, rng: seedFromText(name) };
      this.head = (last?.seq as number | undefined) ?? 0;
      ({ lot: this.lot, lotCount: this.lotCount, rng: this.rng } = saved);
      this.boots = this.getMeta("boots", 0) + 1;
      this.setMeta("boots", this.boots);
      // An open Lot must always have an alarm; set it again if storage lost it.
      if (this.lot && (await ctx.storage.getAlarm()) === null) {
        await ctx.storage.setAlarm(this.lot.deadline);
      }
    });
  }

  /**
   * Runs one SQL statement.
   *
   * @param query - The statement, with `?` for each value.
   * @param binds - The values for the `?` marks.
   * @returns The cursor over its rows.
   */
  private sql(query: string, ...binds: (string | number)[]) {
    return this.ctx.storage.sql.exec(query, ...binds);
  }

  /**
   * Runs a statement that writes, and adds its row writes to the running total.
   *
   * @param query - The statement, with `?` for each value.
   * @param binds - The values for the `?` marks.
   */
  private run(query: string, ...binds: (string | number)[]) {
    const cursor = this.sql(query, ...binds);
    cursor.toArray();
    this.rowsWritten += cursor.rowsWritten;
  }

  /**
   * Reads one saved bookkeeping value.
   *
   * @param key - The value's name.
   * @param fallback - What to return when nothing is saved yet.
   * @returns The saved value or the fallback.
   */
  private getMeta<T>(key: string, fallback: T): T {
    const row = this.sql("SELECT value FROM meta WHERE key = ?", key).toArray()[0];
    return row ? (JSON.parse(row.value as string) as T) : fallback;
  }

  /**
   * Saves one bookkeeping value.
   *
   * @param key - The value's name.
   * @param value - Anything JSON can hold.
   */
  private setMeta(key: string, value: unknown) {
    this.run(
      "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      key,
      JSON.stringify(value),
    );
  }

  /**
   * Sends one message to every connected browser.
   *
   * @param frame - The message.
   */
  private broadcast(frame: Frame) {
    for (const send of this.streams) send(frame);
    const text = wsFrame(frame);
    for (const socket of this.ctx.getWebSockets()) socket.send(text);
  }

  /**
   * Records a new numbered delta, with the room's state after it, as a single row, and sends it to everyone connected.
   *
   * @param delta - The delta body; the room adds its number and the time.
   * @throws When the row cannot be written; nothing is sent in that case.
   */
  private append(delta: Record<string, unknown>) {
    const seq = this.head + 1;
    const body = { ...delta, seq, at: Date.now() };
    const state: SavedState = { lot: this.lot, lotCount: this.lotCount, rng: this.rng };
    this.run(
      "INSERT INTO events (seq, body, state) VALUES (?, ?, ?)",
      seq,
      JSON.stringify(body),
      JSON.stringify(state),
    );
    this.head = seq;
    this.broadcast({ event: "delta", seq, data: body });
  }

  /**
   * Works out what a connecting browser must be sent first.
   *
   * @param lastSeq - The last delta number the browser saw, if any.
   * @returns A snapshot, or exactly the deltas the browser missed.
   */
  private catchUp(lastSeq: number | undefined): Frame[] {
    const plan = planResume({ oldestSeq: 1, headSeq: this.head, lastSeq });
    if (plan.kind === "snapshot") {
      return [
        {
          event: "snapshot",
          seq: this.head,
          data: { type: "snapshot", seq: this.head, lot: this.lot },
        },
      ];
    }
    const rows = this.sql(
      "SELECT seq, body FROM events WHERE seq >= ? ORDER BY seq",
      plan.from,
    ).toArray();
    return rows.map((r) => ({
      event: "delta",
      seq: r.seq as number,
      data: JSON.parse(r.body as string),
    }));
  }

  /**
   * Answers one request from the web Worker: a stream, a command or a diagnostic read.
   *
   * @param request - The request, addressed `/lobby/<CODE>/<action>`.
   * @returns The reply.
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const action = url.pathname.split("/")[3];
    const last = request.headers.get("last-event-id") ?? url.searchParams.get("lastSeq");
    const lastSeq = last !== null && /^\d+$/.test(last) ? Number(last) : undefined;

    if (request.method === "GET" && action === "events")
      return this.openEventStream(request, lastSeq);
    if (request.method === "GET" && action === "ws") return this.openWebSocket(request, lastSeq);
    if (request.method === "GET" && action === "state") return this.report();
    if (request.method === "POST" && (COMMAND_ACTIONS as readonly string[]).includes(action)) {
      // Read the body first, then apply at once with no wait in between, so bids are applied in the order they arrive.
      const body = await request.json().catch(() => ({}));
      return this.command(action, body);
    }
    return json({ error: "not found" }, 404);
  }

  /**
   * Starts a server-sent-events stream and sends the catch-up messages straight away.
   *
   * @param request - The request; aborting it ends the stream.
   * @param lastSeq - The last delta number the browser saw, if any.
   * @returns The streaming response.
   */
  private openEventStream(request: Request, lastSeq: number | undefined): Response {
    const { readable, writable } = new TransformStream<Uint8Array>();
    const writer = writable.getWriter();
    const encoder = new TextEncoder();
    const sink: Sink = (frame) => {
      writer.write(encoder.encode(sseFrame(frame))).catch(() => this.streams.delete(sink));
    };
    for (const frame of this.catchUp(lastSeq)) sink(frame);
    this.streams.add(sink);
    request.signal.addEventListener("abort", () => {
      this.streams.delete(sink);
      writer.close().catch(() => {});
    });
    return new Response(readable, {
      headers: {
        "content-type": "text/event-stream",
        "cache-control": "no-store",
        "x-accel-buffering": "no",
      },
    });
  }

  /**
   * Accepts a WebSocket the hibernation way (the room may sleep between messages) and sends the catch-up.
   *
   * @param request - The upgrade request.
   * @param lastSeq - The last delta number the browser saw, if any.
   * @returns The 101 upgrade response, or 426 when the request is not a WebSocket upgrade.
   */
  private openWebSocket(request: Request, lastSeq: number | undefined): Response {
    if (request.headers.get("upgrade") !== "websocket")
      return json({ error: "expected a WebSocket" }, 426);
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    for (const frame of this.catchUp(lastSeq)) server.send(wsFrame(frame));
    return new Response(null, { status: 101, webSocket: client });
  }

  /**
   * Answers "ping" with "pong" so a client can check the socket is alive.
   *
   * @param socket - The socket the message came on.
   * @param message - What the browser sent.
   */
  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    if (message === "ping") socket.send("pong");
  }

  /**
   * Closes our end when the browser closes its end.
   *
   * @param socket - The socket that closed.
   * @param code - The close code the browser sent (1005 means none was sent).
   */
  webSocketClose(socket: WebSocket, code: number) {
    socket.close(code === 1005 ? 1000 : code);
  }

  /**
   * Applies one command as of now and replies with its result. A bid that cannot be saved leaves the room as it was.
   *
   * @param action - The action name from the address.
   * @param body - The untrusted JSON body.
   * @returns 200 with the new delta number, 400 for a bad body, or 409 when the command is refused.
   */
  private command(action: string, body: unknown): Response {
    const now = Date.now();
    const command = parseRoomCommand(action, body);
    if (!command) return json({ error: "invalid" }, 400);
    if (command.action === "say") {
      this.append({ type: "said", text: command.text });
      return json({ ok: true, seq: this.head });
    }
    const before = { lot: this.lot, lotCount: this.lotCount };
    try {
      if (command.action === "open") {
        if (this.lot) return json({ error: "lot already open" }, 409);
        this.lotCount += 1;
        this.lot = openLot(this.lotCount, now);
        // Not awaited on purpose: storage keeps writes in call order, so a later bid's alarm always wins.
        this.ctx.storage.setAlarm(this.lot.deadline);
        this.append(lotOpenedDelta(this.lot));
      } else {
        const result = this.lot
          ? placeBid(this.lot, command.bidder, command.amount, now)
          : ({ ok: false, reason: "closed" } as const);
        if (!result.ok) return json({ error: "bid refused", reason: result.reason }, 409);
        this.lot = result.lot;
        this.ctx.storage.setAlarm(this.lot.deadline);
        this.append(bidDelta(this.lot));
      }
    } catch (error) {
      // Put the room back as it was; a stray alarm is harmless because `alarm()` re-checks the Lot.
      ({ lot: this.lot, lotCount: this.lotCount } = before);
      throw error;
    }
    return json({ ok: true, seq: this.head });
  }

  /**
   * The one alarm: closes the Lot when its deadline arrives, drawing a seeded roll that is saved with the result.
   *
   * @throws When the result cannot be saved; the room is put back so the retried alarm can still end the Lot.
   */
  async alarm() {
    if (!this.lot) return;
    if (Date.now() < this.lot.deadline) {
      this.ctx.storage.setAlarm(this.lot.deadline);
      return;
    }
    const { value, state } = nextRandom(this.rng);
    const ended = this.lot;
    const rngBefore = this.rng;
    this.rng = state;
    this.lot = null;
    try {
      this.append(lotEndedDelta(ended, value));
    } catch (error) {
      this.lot = ended;
      this.rng = rngBefore;
      throw error;
    }
  }

  /**
   * Diagnostics for the spike: how often this room woke up, what it holds, and how many rows it has written
   * since waking (a lower bound: it restarts at each wake and leaves out alarm writes). It never reveals the
   * random state. Must not ship.
   *
   * @returns The diagnostics as JSON.
   */
  private report(): Response {
    return json({
      boots: this.boots,
      head: this.head,
      lot: this.lot,
      rowsWrittenSinceBoot: this.rowsWritten,
      openStreams: this.streams.size,
      sockets: this.ctx.getWebSockets().length,
      serverNow: Date.now(),
    });
  }
}

/** The game Worker's front door: sends each request to the room named in the path, `/lobby/<CODE>/<action>`. */
export default {
  /**
   * Finds the room for the Lobby code and hands the request over.
   *
   * @param request - The request, addressed `/lobby/<CODE>/<action>`.
   * @param _env - The Worker's bindings (unused).
   * @param ctx - The execution context, which holds the room namespace.
   * @returns The room's reply.
   */
  async fetch(request: Request, _env: unknown, ctx: ExecutionContext): Promise<Response> {
    const code = new URL(request.url).pathname.split("/")[2] ?? "";
    return (
      ctx.exports as unknown as { GameRoom: DurableObjectNamespace<GameRoom> }
    ).GameRoom.getByName(code).fetch(request);
  },
};
