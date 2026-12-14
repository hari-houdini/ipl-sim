import type { z } from "zod";
import type { LobbyAdapter } from "../protocol/lobby.adapter";
import {
  Command,
  type CommandResult,
  type Delta,
  type ParticipantView,
  type Phase,
  type Resume,
  type Snapshot,
} from "../protocol/protocol.schema";

/**
 * A clock we control by hand, so tests replay the same story with the same times every run.
 */
export class FakeClock {
  private t = 0;
  /**
   * Reads the current fake time.
   *
   * @returns Milliseconds since the clock started.
   */
  now() {
    return this.t;
  }
  /**
   * Moves the fake time forward.
   *
   * @param ms - How many milliseconds to add.
   */
  advance(ms: number) {
    this.t += ms;
  }
}

/** One Participant as the mock stores them: the same fields everyone may see. */
type P = z.infer<typeof ParticipantView>;
/** Like `Omit`, but applied to each member of a union separately, so every event keeps its own fields. */
type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

/**
 * A pretend Lobby that follows the same protocol as the real game, so screens can be built and
 * tested first. It keeps a numbered log of events and holds secrets that it never sends out.
 *
 * @implements {LobbyAdapter}
 */
export class MockLobby implements LobbyAdapter {
  // Hidden on purpose: these must never appear in any snapshot or delta (ADR 0002).
  private readonly seed = "mock-secret-seed-0xC0FFEE";
  private readonly ratings: Record<string, number> = { "mock-cricketer": 97 };

  private phase: Phase = "lobby";
  private people: P[] = [];
  private log: Delta[] = [];

  /**
   * @param clock - The clock used to time-stamp events. Defaults to a new {@link FakeClock}.
   */
  constructor(private readonly clock = new FakeClock()) {
    void this.seed;
    void this.ratings;
  }

  /** The number of the latest event (0 when nothing has happened yet). */
  private get seq() {
    return this.log.length;
  }

  /**
   * Adds one event to the numbered log, stamped with the current time.
   *
   * @param d - The event, without its number and time.
   */
  private emit(d: DistributiveOmit<Delta, "seq" | "at">) {
    this.log.push({ ...d, seq: this.seq + 1, at: this.clock.now() } as Delta);
  }

  /**
   * Checks a viewer's message, applies the rules and records the change.
   *
   * @param viewer - The viewer's session ID.
   * @param raw - The unchecked message as received.
   * @returns `ok` with the new sequence number, or a named error such as `not_admin`.
   */
  send(viewer: string, raw: unknown): CommandResult {
    const parsed = Command.safeParse(raw);
    if (!parsed.success) return { ok: false, error: "invalid_command" };
    const cmd = parsed.data;
    const me = this.people.find((p) => p.id === viewer);

    if (cmd.type === "join") {
      if (me) return { ok: false, error: "already_joined" };
      if (this.phase !== "lobby") return { ok: false, error: "wrong_phase" };
      if (this.people.some((p) => p.name.toLowerCase() === cmd.name.toLowerCase()))
        return { ok: false, error: "name_taken" };
      const p: P = {
        id: viewer,
        name: cmd.name,
        franchise: null,
        locked: false,
        isAdmin: this.people.length === 0,
      };
      this.people.push(p);
      this.emit({ type: "joined", participant: { ...p } });
      return { ok: true, seq: this.seq };
    }
    if (!me) return { ok: false, error: "not_joined" };

    switch (cmd.type) {
      case "lock": {
        if (this.phase !== "franchise-selection") return { ok: false, error: "wrong_phase" };
        if (me.locked) return { ok: false, error: "already_locked" };
        if (this.people.some((p) => p.id !== viewer && p.locked && p.franchise === cmd.franchise))
          return { ok: false, error: "franchise_taken" };
        me.franchise = cmd.franchise;
        me.locked = true;
        this.emit({ type: "locked", id: viewer, franchise: cmd.franchise });
        return { ok: true, seq: this.seq };
      }
      case "unlock": {
        if (this.phase !== "franchise-selection") return { ok: false, error: "wrong_phase" };
        if (!me.locked) return { ok: false, error: "not_locked" };
        me.locked = false;
        me.franchise = null;
        this.emit({ type: "unlocked", id: viewer });
        return { ok: true, seq: this.seq };
      }
      case "advance": {
        if (!me.isAdmin) return { ok: false, error: "not_admin" };
        const next: Phase | null =
          this.phase === "lobby"
            ? "franchise-selection"
            : this.phase === "franchise-selection"
              ? "auction"
              : null;
        if (!next) return { ok: false, error: "wrong_phase" };
        this.phase = next;
        this.emit({ type: "phase", phase: next });
        return { ok: true, seq: this.seq };
      }
      case "leave": {
        this.people = this.people.filter((p) => p.id !== viewer);
        this.emit({ type: "left", id: viewer });
        const heir = this.people[0];
        if (me.isAdmin && heir) {
          heir.isAdmin = true;
          this.emit({ type: "adminChanged", id: heir.id });
        }
        return { ok: true, seq: this.seq };
      }
      default:
        // bid, setXI, voteSkip arrive with later phases; valid shape but not yet playable.
        return { ok: false, error: "wrong_phase" };
    }
  }

  /**
   * Connects or reconnects a viewer.
   *
   * @param viewer - The viewer's session ID.
   * @param lastSeq - The last event number the viewer saw, if any.
   * @returns The events they missed (in order), or a full snapshot if they have no valid number.
   */
  connect(viewer: string, lastSeq?: number): Resume {
    if (lastSeq !== undefined && lastSeq >= 0 && lastSeq <= this.seq) {
      return { kind: "deltas", deltas: this.log.filter((d) => d.seq > lastSeq) };
    }
    const snapshot: Snapshot = {
      v: 1,
      seq: this.seq,
      you: viewer,
      phase: this.phase,
      participants: this.people.map((p) => ({ ...p })),
    };
    return { kind: "snapshot", snapshot };
  }
}
