import { MockHub } from "../server/mock/mock-hub.adapter";
import { FakeClock } from "../server/mock/mock-lobby.adapter";
import type { LobbyTransport } from "./lobby-transport.types";

/**
 * Makes a hub that hands out the given codes in order, so tests know the code in advance.
 *
 * @param codes - The codes to hand out.
 * @returns A fresh pretend directory of Lobbies.
 */
export function hubWithCodes(...codes: string[]): MockHub {
  return hubWithClock(...codes).hub;
}

/**
 * Like {@link hubWithCodes}, but also hands back the clock so a test can let time pass (previews, countdowns, Deadlines).
 *
 * @param codes - The codes to hand out.
 * @returns The hub and the clock it runs on.
 */
export function hubWithClock(...codes: string[]): { hub: MockHub; clock: FakeClock } {
  const queue = [...codes];
  const clock = new FakeClock();
  return { hub: new MockHub(clock, () => queue.shift() ?? "ZZZZZZ"), clock };
}

/**
 * Lets one pretend person talk to a hub in the same process, as the browser would over HTTP.
 *
 * @param hub - The shared hub.
 * @param viewer - This person's session ID.
 * @returns A transport the screens can use.
 */
export function hubTransport(hub: MockHub, viewer: string): LobbyTransport {
  return {
    create: async (input) => hub.create(viewer, input),
    send: async (code, command) => hub.send(code, viewer, command),
    connect: async (code, lastSeq) => hub.connect(code, viewer, lastSeq),
  };
}

/**
 * Looks up the public id a viewer has in a Lobby, as other people's screens would see it.
 *
 * @param hub - The shared hub.
 * @param code - The Lobby code.
 * @param viewer - The viewer's session ID.
 * @returns The public id.
 * @throws Error when the viewer is not in the Lobby.
 */
export function publicId(hub: MockHub, code: string, viewer: string): string {
  const view = hub.connect(code, viewer);
  if (view.kind !== "snapshot" || view.snapshot.you === null) throw new Error("not in the Lobby");
  return view.snapshot.you;
}
