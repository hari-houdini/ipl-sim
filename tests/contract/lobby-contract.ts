import { describe, expect, it } from "vitest";
import type { LobbyAdapter } from "../../src/server/protocol/adapter";
import { CommandResult, Delta, Resume } from "../../src/server/protocol/schemas";

/**
 * The shared rulebook any Lobby implementation must obey. Run it against the mock now and the
 * real game core later.
 *
 * @param name - A label for the implementation being tested.
 * @param make - Builds a fresh, empty Lobby for each test.
 */
export function runLobbyContract(name: string, make: () => LobbyAdapter) {
  describe(`Lobby contract: ${name}`, () => {
    const admin = "s-admin";
    const ann = "s-ann";

    it("rejects malformed commands without changing state", () => {
      const l = make();
      for (const bad of [
        null,
        {},
        { type: "join" },
        { type: "join", name: "" },
        { type: "bid", lot: -1, amountLakh: 5 },
        { type: "nope" },
      ]) {
        expect(l.send(admin, bad)).toEqual({ ok: false, error: "invalid_command" });
      }
      const r = l.connect(admin);
      expect(r.kind === "snapshot" && r.snapshot.seq).toBe(0);
    });

    it("first joiner is Admin; results match the schema", () => {
      const l = make();
      const res = l.send(admin, { type: "join", name: "Hari" });
      expect(CommandResult.parse(res)).toEqual({ ok: true, seq: 1 });
      l.send(ann, { type: "join", name: "Ann" });
      const r = l.connect(ann);
      Resume.parse(r);
      if (r.kind !== "snapshot") throw new Error("expected snapshot");
      expect(r.snapshot.you).toBe(ann);
      expect(r.snapshot.participants.map((p) => [p.name, p.isAdmin])).toEqual([
        ["Hari", true],
        ["Ann", false],
      ]);
    });

    it("only the Admin can advance", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(ann, { type: "join", name: "Ann" });
      expect(l.send(ann, { type: "advance" })).toEqual({ ok: false, error: "not_admin" });
      expect(l.send(admin, { type: "advance" }).ok).toBe(true);
    });

    it("first to Lock wins a Franchise, and Unlock frees it", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(ann, { type: "join", name: "Ann" });
      l.send(admin, { type: "advance" });
      expect(l.send(admin, { type: "lock", franchise: "MI" }).ok).toBe(true);
      expect(l.send(ann, { type: "lock", franchise: "MI" })).toEqual({
        ok: false,
        error: "franchise_taken",
      });
      l.send(admin, { type: "unlock" });
      expect(l.send(ann, { type: "lock", franchise: "MI" }).ok).toBe(true);
    });

    it("a reconnecting client receives exactly the deltas it missed, in order", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(ann, { type: "join", name: "Ann" });
      const seen = l.connect(ann);
      if (seen.kind !== "snapshot") throw new Error("expected snapshot");
      l.send(admin, { type: "advance" });
      l.send(admin, { type: "lock", franchise: "CSK" });
      const r = l.connect(ann, seen.snapshot.seq);
      if (r.kind !== "deltas") throw new Error("expected deltas");
      expect(r.deltas.map((d) => d.seq)).toEqual([seen.snapshot.seq + 1, seen.snapshot.seq + 2]);
      expect(r.deltas.map((d) => d.type)).toEqual(["phase", "locked"]);
      for (const d of r.deltas) Delta.parse(d);
    });

    it("tells resuming clients who the new Admin is when the Admin leaves", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(ann, { type: "join", name: "Ann" });
      l.send(admin, { type: "leave" });
      const r = l.connect(ann, 2);
      if (r.kind !== "deltas") throw new Error("expected deltas");
      expect(r.deltas.map((d) => d.type)).toEqual(["left", "adminChanged"]);
      expect(r.deltas[1]).toMatchObject({ type: "adminChanged", id: ann });
    });

    it("refuses to Lock a second Franchise without an Unlock", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(admin, { type: "advance" });
      l.send(admin, { type: "lock", franchise: "MI" });
      expect(l.send(admin, { type: "lock", franchise: "CSK" })).toEqual({
        ok: false,
        error: "already_locked",
      });
    });

    it("gives a full snapshot to a client claiming a sequence number from the future", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      expect(l.connect(admin, 99).kind).toBe("snapshot");
    });

    it("a client already up to date receives no deltas", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      const r = l.connect(admin, 1);
      expect(r).toEqual({ kind: "deltas", deltas: [] });
    });

    it("never exposes hidden ratings or the Lobby seed", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(admin, { type: "advance" });
      l.send(admin, { type: "lock", franchise: "MI" });
      l.send(ann, { type: "join", name: "Ann" });
      l.send(admin, { type: "leave" });
      const out = JSON.stringify([l.connect(ann), l.connect(ann, 0), l.connect(admin)]);
      expect(out).not.toMatch(/seed|rating|mock-secret|0xC0FFEE/i);
    });
  });
}
