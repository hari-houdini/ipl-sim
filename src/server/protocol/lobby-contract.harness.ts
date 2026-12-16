import { describe, expect, it } from "vitest";
import type { LobbyAdapter } from "./lobby.adapter";
import { CommandResult, Delta, MAX_PARTICIPANTS, Resume, Snapshot } from "./protocol.schema";

/**
 * Looks up the public id a viewer was given in a Lobby (session IDs are secret, so other people only see public ids).
 *
 * @param lobby - The Lobby.
 * @param viewer - The viewer's session ID.
 * @returns The viewer's public id.
 * @throws Error when the viewer is not in the Lobby.
 */
function publicIdOf(lobby: LobbyAdapter, viewer: string): string {
  const view = lobby.connect(viewer);
  if (view.kind !== "snapshot" || view.snapshot.you === null) throw new Error("not in the Lobby");
  return view.snapshot.you;
}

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
      expect(r.snapshot.you).toBe(r.snapshot.participants[1].id);
      expect(r.snapshot.you).not.toBe(ann);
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
      expect(r.deltas[1]).toMatchObject({ type: "adminChanged", id: publicIdOf(l, ann) });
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

    it("shows the Lobby code, the timing setting and the capacity in every snapshot", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      const r = l.connect(admin);
      if (r.kind !== "snapshot") throw new Error("expected snapshot");
      Snapshot.parse(r.snapshot);
      expect(r.snapshot.capacity).toBe(MAX_PARTICIPANTS);
    });

    it("refuses a join when the Lobby is full, then accepts it again once someone leaves", () => {
      const l = make();
      for (let index = 0; index < MAX_PARTICIPANTS; index += 1) {
        expect(l.send(`s-${index}`, { type: "join", name: `Fan ${index}` }).ok).toBe(true);
      }
      expect(l.send("s-late", { type: "join", name: "Late" })).toEqual({
        ok: false,
        error: "lobby_full",
      });
      l.send("s-3", { type: "leave" });
      expect(l.send("s-late", { type: "join", name: "Late" }).ok).toBe(true);
    });

    it("refuses a join once the game has started, with its own error", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(admin, { type: "advance" });
      expect(l.send(ann, { type: "join", name: "Ann" })).toEqual({
        ok: false,
        error: "lobby_started",
      });
    });

    it("refuses an inappropriate display name", () => {
      const l = make();
      expect(l.send(admin, { type: "join", name: "sh1t" })).toEqual({
        ok: false,
        error: "name_not_allowed",
      });
      expect(l.send(admin, { type: "join", name: "Hari" }).ok).toBe(true);
    });

    it("lets only the Admin remove a Participant, before the Auction", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(ann, { type: "join", name: "Ann" });
      const adminId = publicIdOf(l, admin);
      const annId = publicIdOf(l, ann);
      expect(l.send(ann, { type: "remove", id: adminId })).toEqual({
        ok: false,
        error: "not_admin",
      });
      expect(l.send(admin, { type: "remove", id: "s-nobody" })).toEqual({
        ok: false,
        error: "no_such_participant",
      });
      expect(l.send(admin, { type: "remove", id: adminId })).toEqual({
        ok: false,
        error: "no_such_participant",
      });
      expect(l.send(admin, { type: "remove", id: annId }).ok).toBe(true);
      const after = l.connect(admin, 2);
      if (after.kind !== "deltas") throw new Error("expected deltas");
      expect(after.deltas).toMatchObject([{ type: "removed", id: annId }]);
      const view = l.connect(admin);
      if (view.kind !== "snapshot") throw new Error("expected snapshot");
      expect(view.snapshot.participants.map((person) => person.id)).toEqual([adminId]);
      // A removed person is no longer in the Lobby.
      expect(l.send(ann, { type: "advance" })).toEqual({ ok: false, error: "not_joined" });
    });

    it("does not let a removed person rejoin", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(ann, { type: "join", name: "Ann" });
      l.send(admin, { type: "remove", id: publicIdOf(l, ann) });
      expect(l.send(ann, { type: "join", name: "Ann" })).toEqual({ ok: false, error: "removed" });
    });

    it("never shows a session ID to anyone, and shows no id to someone not in the Lobby", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(ann, { type: "join", name: "Ann" });
      const out = JSON.stringify([l.connect(ann), l.connect(admin, 0)]);
      expect(out).not.toContain(admin);
      expect(out).not.toContain(ann);
      const stranger = l.connect("s-stranger");
      expect(stranger.kind === "snapshot" && stranger.snapshot.you).toBeNull();
    });

    it("refuses removal once the game has started", () => {
      const l = make();
      l.send(admin, { type: "join", name: "Hari" });
      l.send(ann, { type: "join", name: "Ann" });
      l.send(admin, { type: "advance" });
      expect(l.send(admin, { type: "remove", id: publicIdOf(l, ann) })).toEqual({
        ok: false,
        error: "wrong_phase",
      });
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
