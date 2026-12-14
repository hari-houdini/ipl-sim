import { describe, expect, it } from "vitest";
import { newLobbyCode } from "./lobby-code.service";
import { post, sse, state, ws } from "./room-client.harness";
import { nextRandom, seedFromText } from "./seeded-random.engine";

/**
 * Waits without touching the room, so it can go idle and be evicted from memory.
 *
 * @param ms - How long to stay quiet.
 * @returns A promise that settles after that time.
 */
const idle = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** How long to leave a room alone before expecting the runtime to have evicted it. */
const QUIET_MS = 13_000;

describe("an idle room is evicted and rebuilds itself from storage", () => {
  it.concurrent("a returning client gets exactly the deltas it missed after eviction", async () => {
    const code = newLobbyCode();
    for (const text of ["one", "two", "three"]) await post(code, "say", { text });
    expect((await state(code)).boots).toBe(1);
    await idle(QUIET_MS);
    const back = sse(code, 1);
    const got = await back.until(2);
    back.close();
    expect(got.map((m) => [m.seq, m.data.text])).toEqual([
      [2, "two"],
      [3, "three"],
    ]);
    const after = await state(code);
    expect(after.boots).toBeGreaterThanOrEqual(2);
    expect(after.head).toBe(3);
  }, 40_000);

  it.concurrent("a room with only a pending alarm hibernates, keeps its deadline and seeded random state, and still ends the Lot", async () => {
    const code = newLobbyCode();
    const socket = ws(code);
    await socket.until(1);
    await post(code, "open");
    const opened = (await socket.untilType("lotOpened")).data;
    const before = await state(code);
    expect(before.boots).toBe(1);
    await idle(QUIET_MS);
    const after = await state(code);
    expect(after.boots).toBeGreaterThanOrEqual(2);
    expect(after.lot?.deadline).toBe(opened.deadline);
    // The socket stayed open across the eviction, and the alarm still fires on time.
    const ended = await socket.untilType("lotEnded", 15_000);
    socket.close();
    expect(ended.data.roll).toBe(nextRandom(seedFromText(code)).value);
    expect(Math.abs(ended.at - (opened.deadline as number))).toBeLessThan(1000);
  }, 40_000);
});
