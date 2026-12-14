// Quota burn test (spike 6). Run a build first, start it with `pnpm preview`, then:
//   TARGET_URL=http://localhost:4321 LOBBIES=10 BOTS=10 MINUTES=3 node scripts/quota-burn.script.mjs
// It plays ten Lobbies of ten bots through the real streaming path, counts requests and row
// writes, and scales the result to the free plan's daily limits. Use MINUTES=60 for the full hour.
import { newLobbyCode } from "../src/server/game/lobby-code.service.ts";
import { estimate } from "../src/server/game/quota-estimate.engine.ts";

/** Where the app is running. */
const target = process.env.TARGET_URL ?? "http://localhost:4321";
/** How many Lobbies run at once. */
const lobbies = Number(process.env.LOBBIES ?? 10);
/** How many bots join each Lobby. */
const bots = Number(process.env.BOTS ?? 10);
/** How long to keep opening Lots, in minutes. */
const minutes = Number(process.env.MINUTES ?? 3);
/** Which stream the bots use: `sse`, `ws` or `mixed`. */
const transport = process.env.TRANSPORT ?? "mixed"; // sse | ws | mixed

/** Running totals of what the run sent. */
const counts = { http: 0, connects: 0, alarms: 0, lots: 0, bids: 0, refused: 0 };
/** Waits for a number of milliseconds. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Sends a command to a room and counts it as one request.
 *
 * @param code - The Lobby code.
 * @param action - `open`, `bid` or `say`.
 * @param body - The JSON body.
 * @returns The HTTP status.
 */
async function post(code, action, body = {}) {
  counts.http += 1;
  const res = await fetch(`${target}/lobby/${code}/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  await res.arrayBuffer();
  return res.status;
}

/**
 * Connects one bot to a room's stream and calls `onDelta` for each delta, until `signal` aborts.
 *
 * @param code - The Lobby code.
 * @param kind - `sse` or `ws`.
 * @param onDelta - Called with each delta body.
 * @param signal - Aborts the connection.
 * @returns A promise that settles when the connection ends.
 */
async function listen(code, kind, onDelta, signal) {
  counts.connects += 1;
  if (kind === "ws") {
    const socket = new WebSocket(`${target.replace("http", "ws")}/lobby/${code}/ws`, {
      headers: { origin: target },
    });
    socket.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      if (m.event === "delta") onDelta(m.data);
    };
    signal.addEventListener("abort", () => socket.close());
    return;
  }
  const res = await fetch(`${target}/lobby/${code}/events`, { signal }).catch(() => null);
  if (!res) return;
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read().catch(() => ({ done: true }));
    if (done) return;
    buf += dec.decode(value, { stream: true });
    for (let i = buf.indexOf("\n\n"); i !== -1; i = buf.indexOf("\n\n")) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (block.includes("event: delta"))
        onDelta(
          JSON.parse(
            block
              .split("\n")
              .find((l) => l.startsWith("data: "))
              .slice(6),
          ),
        );
    }
  }
}

/**
 * Runs one Lobby: its bots connect, then Lots open one after another and the bots bid at random until each closes.
 *
 * @param index - Which Lobby this is, for the report.
 * @param until - When to stop, in milliseconds since 1970.
 * @returns The Lobby code.
 */
async function runLobby(index, until) {
  const code = newLobbyCode();
  const stop = new AbortController();
  let lotEnded = () => {};
  let amount = 0;
  /** Tracks the top bid and wakes the Lobby loop when a Lot ends. */
  const onDelta = (d) => {
    if (d.type === "bid") amount = Math.max(amount, d.amount);
    if (d.type === "lotEnded") {
      counts.alarms += 1; // one per Lot that really closed
      amount = 0;
      lotEnded();
    }
  };
  for (let b = 0; b < bots; b++) {
    const kind = transport === "mixed" ? (b % 2 ? "ws" : "sse") : transport;
    listen(code, kind, b === 0 ? onDelta : () => {}, stop.signal);
  }
  await sleep(500);
  while (Date.now() < until) {
    const ended = new Promise((r) => (lotEnded = r));
    await post(code, "open");
    counts.lots += 1;
    await sleep(3100); // the preview
    const biddingEnds = Date.now() + 60_000;
    let over = false;
    ended.then(() => (over = true));
    while (!over && Date.now() < biddingEnds) {
      // The Lobby's next bid comes 1 to 2.5 seconds later, a little above the top bid, a few times per Lot.
      await sleep(1000 + Math.random() * 1500);
      if (over || counts.bids > 1e9) break;
      if (Math.random() < 0.7) {
        counts.bids += 1;
        const status = await post(code, "bid", {
          bidder: `bot${Math.floor(Math.random() * bots)}`,
          amount: amount + 5,
        });
        if (status !== 200) counts.refused += 1;
      } else if (Math.random() < 0.4) {
        // Let the countdown run out.
        await Promise.race([ended, sleep(9000)]);
      }
    }
    await Promise.race([ended, sleep(10_000)]);
    await sleep(500);
  }
  const state = await (await fetch(`${target}/lobby/${code}/state`)).json();
  counts.http += 1;
  stop.abort();
  console.log(
    `lobby ${index + 1}/${lobbies} ${code}: head ${state.head}, rows written ${state.rowsWrittenSinceBoot}, boots ${state.boots}`,
  );
  return state;
}

const started = Date.now();
const states = await Promise.all(
  Array.from({ length: lobbies }, (_, i) => runLobby(i, started + minutes * 60_000)),
);
const seconds = (Date.now() - started) / 1000;
const rowsWritten = states.reduce((sum, s) => sum + s.rowsWrittenSinceBoot, 0);
// Rooms stay in memory while a bot holds a stream open, so the run's duration is counted as active time.
const result = estimate({
  lobbies,
  seconds,
  workerRequests: counts.http + counts.connects,
  doRequests: counts.http + counts.connects + counts.alarms,
  rowsWritten,
  activeSeconds: lobbies * seconds,
});
console.log(
  JSON.stringify(
    {
      transport,
      lobbies,
      bots,
      seconds: Math.round(seconds),
      counts,
      rowsWritten,
      estimate: result,
    },
    null,
    2,
  ),
);
