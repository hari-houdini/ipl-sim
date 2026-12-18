import { describe, expect, it } from "vitest";
import { MockHub } from "./mock-hub.adapter";
import { FakeClock } from "./mock-lobby.adapter";

/**
 * Builds a hub whose codes come from a fixed list, so tests know them in advance.
 *
 * @param codes - The codes to hand out, in order.
 * @returns The hub.
 */
function hubWith(...codes: string[]): MockHub {
  const queue = [...codes];
  return new MockHub(new FakeClock(), () => queue.shift() ?? "ZZZZZZ");
}

describe("creating a Lobby", () => {
  it("makes the creator the Admin and returns the code", () => {
    const hub = hubWith("ABC234");
    expect(hub.create("host", { name: "Hari", timing: "relaxed" })).toEqual({
      ok: true,
      code: "ABC234",
    });
    const view = hub.connect("ABC234", "host");
    if (view.kind !== "snapshot") throw new Error("expected snapshot");
    expect(view.snapshot).toMatchObject({ code: "ABC234", timing: "relaxed" });
    expect(view.snapshot.participants).toMatchObject([{ name: "Hari", isAdmin: true }]);
  });

  it("refuses a bad name or timing and creates nothing", () => {
    const hub = hubWith("ABC234");
    expect(hub.create("host", { name: "", timing: "standard" })).toEqual({
      ok: false,
      error: "invalid_command",
    });
    expect(hub.create("host", { name: "Hari", timing: "fast" })).toEqual({
      ok: false,
      error: "invalid_command",
    });
    expect(hub.create("host", { name: "sh1t", timing: "standard" })).toEqual({
      ok: false,
      error: "name_not_allowed",
    });
    expect(hub.connect("ABC234", "host")).toEqual({ kind: "missing" });
  });

  it("skips a code that is already taken", () => {
    const hub = hubWith("ABC234", "ABC234", "DEF567");
    hub.create("one", { name: "One", timing: "standard" });
    expect(hub.create("two", { name: "Two", timing: "standard" })).toEqual({
      ok: true,
      code: "DEF567",
    });
  });
});

describe("finding a Lobby by code", () => {
  it("gives a named error for an unknown code", () => {
    const hub = hubWith();
    expect(hub.send("NOPE22", "viewer", { type: "join", name: "Ann" })).toEqual({
      ok: false,
      error: "lobby_not_found",
    });
    expect(hub.connect("NOPE22", "viewer")).toEqual({ kind: "missing" });
  });

  it("lets a friend join with the code and sends the same events to everyone", () => {
    const hub = hubWith("ABC234");
    hub.create("host", { name: "Hari", timing: "standard" });
    expect(hub.send("ABC234", "ann", { type: "join", name: "Ann" }).ok).toBe(true);
    const resumed = hub.connect("ABC234", "host", 2);
    if (resumed.kind !== "deltas") throw new Error("expected deltas");
    expect(resumed.deltas).toMatchObject([{ type: "joined", participant: { name: "Ann" } }]);
  });

  it("treats a lower-case code the same as the capitals", () => {
    const hub = hubWith("ABC234");
    hub.create("host", { name: "Hari", timing: "standard" });
    expect(hub.send("abc234", "ann", { type: "join", name: "Ann" }).ok).toBe(true);
  });
});
