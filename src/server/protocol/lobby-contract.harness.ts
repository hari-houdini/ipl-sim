import { describe, expect, it } from "vitest";
import type { LobbyAdapter } from "./lobby.adapter";
import { MAX_PARTICIPANTS } from "./lobby-limits.const";
import { CommandResult, Delta, Resume, Snapshot } from "./protocol.schema";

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
      const lobby = make();
      for (const bad of [
        null,
        {},
        { type: "join" },
        { type: "join", name: "" },
        { type: "bid", lot: -1, amountLakh: 5 },
        { type: "nope" },
      ]) {
        expect(lobby.send(admin, bad)).toEqual({ ok: false, error: "invalid_command" });
      }
      const resume = lobby.connect(admin);
      expect(resume.kind === "snapshot" && resume.snapshot.seq).toBe(0);
    });

    it("first joiner is Admin; results match the schema", () => {
      const lobby = make();
      const res = lobby.send(admin, { type: "join", name: "Hari" });
      expect(CommandResult.parse(res)).toEqual({ ok: true, seq: 2 });
      lobby.send(ann, { type: "join", name: "Ann" });
      const resume = lobby.connect(ann);
      Resume.parse(resume);
      if (resume.kind !== "snapshot") throw new Error("expected snapshot");
      expect(resume.snapshot.you).toBe(resume.snapshot.participants[1].id);
      expect(resume.snapshot.you).not.toBe(ann);
      expect(resume.snapshot.participants.map((person) => [person.name, person.isAdmin])).toEqual([
        ["Hari", true],
        ["Ann", false],
      ]);
    });

    it("only the Admin can advance", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(ann, { type: "join", name: "Ann" });
      expect(lobby.send(ann, { type: "advance" })).toEqual({ ok: false, error: "not_admin" });
      lobby.send(admin, { type: "lock", franchise: "MI" });
      lobby.send(ann, { type: "lock", franchise: "CSK" });
      expect(lobby.send(admin, { type: "advance" }).ok).toBe(true);
    });

    it("first to Lock wins a Franchise, and Unlock frees it", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(ann, { type: "join", name: "Ann" });
      expect(lobby.send(admin, { type: "lock", franchise: "MI" }).ok).toBe(true);
      expect(lobby.send(ann, { type: "lock", franchise: "MI" })).toEqual({
        ok: false,
        error: "franchise_taken",
      });
      lobby.send(admin, { type: "unlock" });
      expect(lobby.send(ann, { type: "lock", franchise: "MI" }).ok).toBe(true);
    });

    it("a reconnecting client receives exactly the deltas it missed, in order", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(ann, { type: "join", name: "Ann" });
      const seen = lobby.connect(ann);
      if (seen.kind !== "snapshot") throw new Error("expected snapshot");
      lobby.send(admin, { type: "lock", franchise: "CSK" });
      lobby.send(ann, { type: "lock", franchise: "MI" });
      const resume = lobby.connect(ann, seen.snapshot.seq);
      if (resume.kind !== "deltas") throw new Error("expected deltas");
      expect(resume.deltas.map((delta) => delta.seq)).toEqual([
        seen.snapshot.seq + 1,
        seen.snapshot.seq + 2,
      ]);
      expect(resume.deltas.map((delta) => delta.type)).toEqual(["locked", "locked"]);
      for (const delta of resume.deltas) Delta.parse(delta);
    });

    it("tells resuming clients who the new Admin is when the Admin leaves", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(ann, { type: "join", name: "Ann" });
      lobby.send(admin, { type: "leave" });
      const resume = lobby.connect(ann, 3);
      if (resume.kind !== "deltas") throw new Error("expected deltas");
      expect(resume.deltas.map((delta) => delta.type)).toEqual(["left", "adminChanged"]);
      expect(resume.deltas[1]).toMatchObject({ type: "adminChanged", id: publicIdOf(lobby, ann) });
    });

    it("refuses to Lock a second Franchise without an Unlock", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(admin, { type: "lock", franchise: "MI" });
      expect(lobby.send(admin, { type: "lock", franchise: "CSK" })).toEqual({
        ok: false,
        error: "already_locked",
      });
    });

    it("gives a full snapshot to a client claiming a sequence number from the future", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      expect(lobby.connect(admin, 99).kind).toBe("snapshot");
    });

    it("a client already up to date receives no deltas", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      const resume = lobby.connect(admin, 2);
      expect(resume).toMatchObject({ kind: "deltas", deltas: [] });
    });

    it("shows the Lobby code, the timing setting and the capacity in every snapshot", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      const resume = lobby.connect(admin);
      if (resume.kind !== "snapshot") throw new Error("expected snapshot");
      Snapshot.parse(resume.snapshot);
      expect(resume.snapshot.capacity).toBe(MAX_PARTICIPANTS);
    });

    it("refuses a join when the Lobby is full, then accepts it again once someone leaves", () => {
      const lobby = make();
      for (let index = 0; index < MAX_PARTICIPANTS; index += 1) {
        expect(lobby.send(`s-${index}`, { type: "join", name: `Fan ${index}` }).ok).toBe(true);
      }
      expect(lobby.send("s-late", { type: "join", name: "Late" })).toEqual({
        ok: false,
        error: "lobby_full",
      });
      lobby.send("s-3", { type: "leave" });
      expect(lobby.send("s-late", { type: "join", name: "Late" }).ok).toBe(true);
    });

    it("refuses a join once the game has started, with its own error", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(admin, { type: "lock", franchise: "MI" });
      lobby.send(admin, { type: "advance" });
      expect(lobby.send(ann, { type: "join", name: "Ann" })).toEqual({
        ok: false,
        error: "lobby_started",
      });
    });

    it("refuses an inappropriate display name", () => {
      const lobby = make();
      expect(lobby.send(admin, { type: "join", name: "sh1t" })).toEqual({
        ok: false,
        error: "name_not_allowed",
      });
      expect(lobby.send(admin, { type: "join", name: "Hari" }).ok).toBe(true);
    });

    it("lets only the Admin remove a Participant, before the Auction", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(ann, { type: "join", name: "Ann" });
      const adminId = publicIdOf(lobby, admin);
      const annId = publicIdOf(lobby, ann);
      expect(lobby.send(ann, { type: "remove", id: adminId })).toEqual({
        ok: false,
        error: "not_admin",
      });
      expect(lobby.send(admin, { type: "remove", id: "s-nobody" })).toEqual({
        ok: false,
        error: "no_such_participant",
      });
      expect(lobby.send(admin, { type: "remove", id: adminId })).toEqual({
        ok: false,
        error: "no_such_participant",
      });
      expect(lobby.send(admin, { type: "remove", id: annId }).ok).toBe(true);
      const after = lobby.connect(admin, 3);
      if (after.kind !== "deltas") throw new Error("expected deltas");
      expect(after.deltas).toMatchObject([{ type: "removed", id: annId }]);
      const view = lobby.connect(admin);
      if (view.kind !== "snapshot") throw new Error("expected snapshot");
      expect(view.snapshot.participants.map((person) => person.id)).toEqual([adminId]);
      // A removed person is no longer in the Lobby.
      expect(lobby.send(ann, { type: "advance" })).toEqual({ ok: false, error: "not_joined" });
    });

    it("does not let a removed person rejoin", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(ann, { type: "join", name: "Ann" });
      lobby.send(admin, { type: "remove", id: publicIdOf(lobby, ann) });
      expect(lobby.send(ann, { type: "join", name: "Ann" })).toEqual({
        ok: false,
        error: "removed",
      });
    });

    it("never shows a session ID to anyone, and shows no id to someone not in the Lobby", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(ann, { type: "join", name: "Ann" });
      const out = JSON.stringify([lobby.connect(ann), lobby.connect(admin, 0)]);
      expect(out).not.toContain(admin);
      expect(out).not.toContain(ann);
      const stranger = lobby.connect("s-stranger");
      expect(stranger.kind === "snapshot" && stranger.snapshot.you).toBeNull();
    });

    it("refuses removal once the game has started", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(ann, { type: "join", name: "Ann" });
      lobby.send(admin, { type: "lock", franchise: "MI" });
      lobby.send(ann, { type: "lock", franchise: "CSK" });
      lobby.send(admin, { type: "advance" });
      expect(lobby.send(admin, { type: "remove", id: publicIdOf(lobby, ann) })).toEqual({
        ok: false,
        error: "wrong_phase",
      });
    });

    it("keeps the Admin waiting in Franchise selection until every human has Locked", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(ann, { type: "join", name: "Ann" });
      lobby.send(admin, { type: "lock", franchise: "MI" });
      expect(lobby.send(admin, { type: "advance" })).toEqual({ ok: false, error: "not_ready" });
      lobby.send(ann, { type: "lock", franchise: "CSK" });
      expect(lobby.send(admin, { type: "advance" }).ok).toBe(true);
      const view = lobby.connect(admin);
      expect(view.kind === "snapshot" && view.snapshot.phase).toBe("auction");
    });

    it("lets someone who Unlocks hold the Admin back again", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(admin, { type: "lock", franchise: "MI" });
      lobby.send(admin, { type: "unlock" });
      expect(lobby.send(admin, { type: "advance" })).toEqual({ ok: false, error: "not_ready" });
    });

    it("starts Franchise selection, with its Deadline, as soon as the first person joins", () => {
      const lobby = make();
      const before = lobby.connect(admin);
      if (before.kind !== "snapshot") throw new Error("expected snapshot");
      expect(before.snapshot.phase).toBe("lobby");
      expect(before.snapshot.deadlineAt).toBeNull();
      lobby.send(admin, { type: "join", name: "Hari" });
      const during = lobby.connect(admin);
      if (during.kind !== "snapshot") throw new Error("expected snapshot");
      expect(during.snapshot.deadlineAt).toBeGreaterThan(during.snapshot.serverNow);
    });

    it("never exposes hidden ratings or the Lobby seed", () => {
      const lobby = make();
      lobby.send(admin, { type: "join", name: "Hari" });
      lobby.send(admin, { type: "lock", franchise: "MI" });
      lobby.send(ann, { type: "join", name: "Ann" });
      lobby.send(admin, { type: "leave" });
      const out = JSON.stringify([lobby.connect(ann), lobby.connect(ann, 0), lobby.connect(admin)]);
      expect(out).not.toMatch(/seed|rating|mock-secret|0xC0FFEE/i);
    });
  });
}
