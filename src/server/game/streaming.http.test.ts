import { describe, expect, it } from "vitest";
import { BASE } from "../../../tests/test-server.config";
import { newLobbyCode } from "./lobby-code.service";
import { post, sse, ws } from "./room-client.harness";

describe.each([
  ["server-sent events", sse],
  ["WebSocket", ws],
] as const)("streaming a room over %s through the web Worker", (_name, connect) => {
  it("sends a snapshot first, then numbered deltas in order", async () => {
    const code = newLobbyCode();
    const c = connect(code);
    await c.until(1);
    expect(c.msgs[0].event).toBe("snapshot");
    expect(c.msgs[0].seq).toBe(0);
    for (const text of ["one", "two", "three"]) await post(code, "say", { text });
    const got = await c.until(4);
    c.close();
    expect(got.slice(1).map((m) => [m.event, m.seq, m.data.text])).toEqual([
      ["delta", 1, "one"],
      ["delta", 2, "two"],
      ["delta", 3, "three"],
    ]);
  });

  it("resumes with exactly the deltas it missed, and no snapshot", async () => {
    const code = newLobbyCode();
    const first = connect(code);
    await first.until(1);
    await post(code, "say", { text: "a" });
    await post(code, "say", { text: "b" });
    await first.until(3);
    first.close();
    for (const text of ["c", "d", "e"]) await post(code, "say", { text });
    const back = connect(code, 2);
    const got = await back.until(3);
    back.close();
    expect(got.map((m) => [m.event, m.seq, m.data.text])).toEqual([
      ["delta", 3, "c"],
      ["delta", 4, "d"],
      ["delta", 5, "e"],
    ]);
  });

  it("sends a new client a snapshot that already includes earlier deltas", async () => {
    const code = newLobbyCode();
    await post(code, "say", { text: "early" });
    const c = connect(code);
    const [snap] = await c.until(1);
    c.close();
    expect(snap.event).toBe("snapshot");
    expect(snap.seq).toBe(1);
  });
});

describe("the streaming doorway", () => {
  it("refuses a stream asked for from another origin", async () => {
    const res = await fetch(`${BASE}/lobby/${newLobbyCode()}/events`, {
      headers: { origin: "https://evil.example" },
    });
    expect(res.status).toBe(403);
    await res.body?.cancel();
  });

  it("refuses a WebSocket upgrade that carries no Origin, and answers a non-upgrade request with 426", async () => {
    const code = newLobbyCode();
    expect((await fetch(`${BASE}/lobby/${code}/ws`)).status).toBe(403);
    const plain = await fetch(`${BASE}/lobby/${code}/ws`, { headers: { origin: BASE } });
    expect(plain.status).toBe(426);
  });

  it("answers a ping on an open WebSocket with a pong", async () => {
    const sock = new WebSocket(`${BASE.replace("http", "ws")}/lobby/${newLobbyCode()}/ws`, {
      headers: { origin: BASE },
    } as never);
    const pong = new Promise<string>((resolve) => {
      sock.onmessage = (e) => {
        if (String(e.data) === "pong") resolve("pong");
      };
      sock.onopen = () => sock.send("ping");
    });
    expect(await pong).toBe("pong");
    sock.close();
  });

  it("refuses a Lobby code that is not six allowed characters", async () => {
    expect((await fetch(`${BASE}/lobby/abc/events`)).status).toBe(404);
  });

  it("adds the browser safety headers to a reply that came through the service binding", async () => {
    const res = await fetch(`${BASE}/lobby/${newLobbyCode()}/state`);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    await res.body?.cancel();
  });

  it("rejects an unknown action and a malformed command", async () => {
    const code = newLobbyCode();
    expect((await post(code, "nope")).status).toBe(404);
    expect((await post(code, "say", { text: 5 })).status).toBe(400);
  });
});

describe("an Auction Lot timer driven by one alarm", () => {
  it("ends two clients' countdown within a second of each other and of the deadline", async () => {
    const code = newLobbyCode();
    const a = sse(code);
    const b = ws(code);
    await a.until(1);
    await b.until(1);
    await post(code, "open");
    const opened = (await a.untilType("lotOpened")).data;
    const firstDeadline = opened.deadline as number;
    // Bidding opens after the 3 s preview; a bid then resets the 15 s countdown to 8 s.
    await new Promise((r) => setTimeout(r, 3200));
    const bid = await post(code, "bid", { bidder: "X", amount: 100 });
    expect(bid.status).toBe(200);
    const bidDelta = (await a.untilType("bid")).data;
    const deadline = bidDelta.deadline as number;
    expect(deadline).toBeLessThan(firstDeadline);
    const endA = await a.untilType("lotEnded", 12_000);
    const endB = await b.untilType("lotEnded", 12_000);
    a.close();
    b.close();
    expect(Math.abs(endA.at - endB.at)).toBeLessThan(1000);
    expect(Math.abs(endA.at - deadline)).toBeLessThan(1000);
    expect(endA.data.winner).toBe("X");
  }, 25_000);

  it("refuses a second Lot while one is open, and a bid that is not above the top bid", async () => {
    const code = newLobbyCode();
    expect((await post(code, "bid", { bidder: "X", amount: 100 })).status).toBe(409); // no Lot yet
    expect((await post(code, "open")).status).toBe(200);
    expect((await post(code, "open")).status).toBe(409);
    await new Promise((r) => setTimeout(r, 3200));
    expect((await post(code, "bid", { bidder: "X", amount: 100 })).status).toBe(200);
    const low = await post(code, "bid", { bidder: "Y", amount: 100 });
    expect(low.status).toBe(409);
    expect(await low.json()).toMatchObject({ reason: "too low" });
  });

  it("refuses a bid during the preview", async () => {
    const code = newLobbyCode();
    await post(code, "open");
    expect((await post(code, "bid", { bidder: "X", amount: 100 })).status).toBe(409);
  });
});
