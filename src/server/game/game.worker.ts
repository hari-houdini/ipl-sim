import { DurableObject } from "cloudflare:workers";
import { type Lot, openLot, placeBid } from "./lot-timer.engine";
import { planResume } from "./resume.engine";
import { BidCommand, COMMAND_ACTIONS, SayCommand } from "./room-command.schema";
import { nextRandom, seedFromText } from "./seeded-random.engine";
import { sseFrame, wsFrame } from "./stream-frame.service";

/** What a room must remember to rebuild itself: the open Lot, how many Lots it has opened, and its random state. */
interface SavedState {
  lot: Lot | null;
  lotCount: number;
  rng: number;
}

/** What one connected browser gets: server-sent events or a WebSocket. */
type Sink = (event: string, seq: number, data: unknown) => void;

/** Builds a JSON reply. */
const json = (body: unknown, status = 200) => Response.json(body, { status });

/**
 * One Lobby's room (spike version). It keeps numbered deltas in its own SQLite, streams them to
 * browsers over server-sent events and WebSockets, runs one Lot countdown from a single alarm, and
 * rebuilds itself from storage after it is evicted. Spike code: the real game core replaces the commands later.
 */
export class GameRoom extends DurableObject {
  private head = 0;
  private lot: Lot | null = null;
  private rng = 0;
  private boots = 0;
  private rowsWritten = 0;
  private lotCount = 0;
  private readonly streams = new Set<Sink>();

  /** Creates the tables on first use and reloads the saved clock, random state and delta count. */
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
    });
  }

  /** Runs one SQL statement and returns its cursor. */
  private sql(query: string, ...binds: (string | number)[]) {
    return this.ctx.storage.sql.exec(query, ...binds);
  }

  /** Runs a statement that writes, and adds its row writes to the running total. */
  private run(query: string, ...binds: (string | number)[]) {
    const cursor = this.sql(query, ...binds);
    cursor.toArray();
    this.rowsWritten += cursor.rowsWritten;
  }

  /** Reads one saved bookkeeping value. */
  private getMeta<T>(key: string, fallback: T): T {
    const row = this.sql("SELECT value FROM meta WHERE key = ?", key).toArray()[0];
    return row ? (JSON.parse(row.value as string) as T) : fallback;
  }

  /** Saves one value. */
  private setMeta(key: string, value: unknown) {
    this.run(
      "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      key,
      JSON.stringify(value),
    );
  }

  /** Sends one message to every connected browser. */
  private broadcast(event: string, seq: number, data: unknown) {
    for (const send of this.streams) send(event, seq, data);
    const frame = wsFrame(event, seq, data);
    for (const socket of this.ctx.getWebSockets()) socket.send(frame);
  }

  /** Records a new numbered delta, with the room's state after it, as a single row, and sends it to everyone connected. */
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
    this.broadcast("delta", seq, body);
  }

  /** Works out what a connecting browser must be sent first (a snapshot, or the deltas it missed). */
  private catchUp(lastSeq: number | undefined): [string, number, unknown][] {
    const plan = planResume({ oldestSeq: 1, headSeq: this.head, lastSeq });
    if (plan.kind === "snapshot")
      return [["snapshot", this.head, { type: "snapshot", seq: this.head, lot: this.lot }]];
    const rows = this.sql(
      "SELECT seq, body FROM events WHERE seq >= ? ORDER BY seq",
      plan.from,
    ).toArray();
    return rows.map((r) => ["delta", r.seq as number, JSON.parse(r.body as string)]);
  }

  /** Answers one request from the web Worker: a stream, a command or a diagnostic read. */
  async fetch(request: Request): Promise<Response> {
    const arrivedAt = Date.now(); // commands are ordered by when they arrive, before the body is read
    const url = new URL(request.url);
    const action = url.pathname.split("/")[3];
    const last = request.headers.get("last-event-id") ?? url.searchParams.get("lastSeq");
    const lastSeq = last !== null && /^\d+$/.test(last) ? Number(last) : undefined;

    if (request.method === "GET" && action === "events")
      return this.openEventStream(request, lastSeq);
    if (request.method === "GET" && action === "ws") return this.openWebSocket(request, lastSeq);
    if (request.method === "GET" && action === "state") return this.report();
    if (request.method === "POST" && (COMMAND_ACTIONS as readonly string[]).includes(action)) {
      return this.command(action, await request.json().catch(() => ({})), arrivedAt);
    }
    return json({ error: "not found" }, 404);
  }

  /** Starts a server-sent-events stream and sends the catch-up messages straight away. */
  private openEventStream(request: Request, lastSeq: number | undefined): Response {
    const { readable, writable } = new TransformStream<Uint8Array>();
    const writer = writable.getWriter();
    const encoder = new TextEncoder();
    const sink: Sink = (event, seq, data) => {
      writer
        .write(encoder.encode(sseFrame(event, seq, data)))
        .catch(() => this.streams.delete(sink));
    };
    for (const [event, seq, data] of this.catchUp(lastSeq)) sink(event, seq, data);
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

  /** Accepts a WebSocket the hibernation way (the room may sleep between messages) and sends the catch-up. */
  private openWebSocket(request: Request, lastSeq: number | undefined): Response {
    if (request.headers.get("upgrade") !== "websocket")
      return json({ error: "expected a WebSocket" }, 426);
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    for (const [event, seq, data] of this.catchUp(lastSeq)) server.send(wsFrame(event, seq, data));
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Keeps an idle socket answering without waking more than needed. */
  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    if (message === "ping") socket.send("pong");
  }

  /** Closes our end when the browser closes its end. */
  webSocketClose(socket: WebSocket, code: number) {
    socket.close(code === 1005 ? 1000 : code);
  }

  /** Applies one command, as of the moment it arrived, and replies with its result. */
  private command(action: string, body: unknown, now: number): Response {
    if (action === "say") {
      const parsed = SayCommand.safeParse(body);
      if (!parsed.success) return json({ error: "invalid" }, 400);
      this.append({ type: "said", text: parsed.data.text });
      return json({ ok: true, seq: this.head });
    }
    if (action === "open") {
      if (this.lot) return json({ error: "lot already open" }, 409);
      this.lotCount += 1;
      this.lot = openLot(this.lotCount, now);
      this.ctx.storage.setAlarm(this.lot.deadline);
      this.append({
        type: "lotOpened",
        lot: this.lot.lot,
        openedAt: this.lot.openedAt,
        deadline: this.lot.deadline,
      });
      return json({ ok: true, seq: this.head });
    }
    const parsed = BidCommand.safeParse(body);
    if (!parsed.success) return json({ error: "invalid" }, 400);
    const result = this.lot
      ? placeBid(this.lot, parsed.data.bidder, parsed.data.amount, now)
      : null;
    if (!result?.ok) return json({ error: "bid refused", reason: result?.reason ?? "closed" }, 409);
    this.lot = result.lot;
    this.ctx.storage.setAlarm(this.lot.deadline);
    this.append({
      type: "bid",
      lot: this.lot.lot,
      bidder: this.lot.leader,
      amount: this.lot.amount,
      deadline: this.lot.deadline,
    });
    return json({ ok: true, seq: this.head });
  }

  /** The one alarm: closes the Lot when its deadline arrives, drawing a seeded roll that is saved with the result. */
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
      this.append({
        type: "lotEnded",
        lot: ended.lot,
        winner: ended.leader,
        amount: ended.amount,
        roll: value,
      });
    } catch (error) {
      // Put the room back as it was so the retried alarm can still end the Lot.
      this.lot = ended;
      this.rng = rngBefore;
      throw error;
    }
  }

  /** Diagnostics for the spike: how often this room woke up, what it holds, and how many rows it has written since waking. */
  private report(): Response {
    return json({
      boots: this.boots,
      head: this.head,
      lot: this.lot,
      rng: this.rng,
      rowsWrittenSinceBoot: this.rowsWritten,
      openStreams: this.streams.size,
      sockets: this.ctx.getWebSockets().length,
      serverNow: Date.now(),
    });
  }
}

/** The game Worker's front door: sends each request to the room named in the path, `/lobby/<CODE>/<action>`. */
export default {
  /** Finds the room for the Lobby code and hands the request over. */
  async fetch(request: Request, _env: unknown, ctx: ExecutionContext): Promise<Response> {
    const code = new URL(request.url).pathname.split("/")[2] ?? "";
    return (
      ctx.exports as unknown as { GameRoom: DurableObjectNamespace<GameRoom> }
    ).GameRoom.getByName(code).fetch(request);
  },
};
