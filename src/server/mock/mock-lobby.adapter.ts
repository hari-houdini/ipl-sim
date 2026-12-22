import type { z } from "zod";
import { awardsViewOf } from "../game/awards-view.engine";
import type { RosterEntry } from "../game/awards-view.schema";
import type { LeagueEntry } from "../game/league.schema";
import { autoPickXi, checkXi } from "../game/xi-rules.engine";
import { computeAwards } from "../match/award-stats.engine";
import type { AwardPlayer } from "../match/match-stats.schema";
import { PURSE_LAKH } from "../protocol/auction-rules.const";
import { isNameAllowed } from "../protocol/display-name.service";
import { humansInMatch } from "../protocol/eliminators.service";
import { FRANCHISE_CODES } from "../protocol/franchise.const";
import { isMajority, leagueTable, qualifiersOf } from "../protocol/league-table.service";
import type { LobbyAdapter } from "../protocol/lobby.adapter";
import {
  AWARDS_READ_ONLY_MS,
  MAX_PARTICIPANTS,
  PRESENT_WITHIN_MS,
  RECONNECT_GRACE_MS,
} from "../protocol/lobby-limits.const";
import { MS_PER_SECOND } from "../protocol/phase-flow.const";
import { deadlineSeconds, nextPhase } from "../protocol/phase-flow.service";
import {
  type AuctionEvent,
  type AwardsView,
  Command,
  type CommandResult,
  type Delta,
  type EliminatorHappening,
  type ParticipantView,
  type Phase,
  type Resume,
  type Snapshot,
  type Timing,
  type XiPicks,
  type YourXi,
} from "../protocol/protocol.schema";
import { HOME_COUNTRY } from "../protocol/squad-rules.const";
import { MockAuction } from "./mock-auction.adapter";
import { MockEliminators } from "./mock-eliminators.adapter";
import { MockLeague } from "./mock-league.adapter";
import { hiddenRatingsOf } from "./mock-pool.const";

/**
 * Anything that can tell the time in milliseconds. It is a set of methods (behaviour), so it is an interface rather
 * than a schema.
 */
export interface Clock {
  /**
   * Reads the current time.
   *
   * @returns Milliseconds on this clock.
   */
  now(): number;
}

/** The real clock: the time on the server, used by the running mock. */
export class RealClock implements Clock {
  /**
   * Reads the real time.
   *
   * @returns Milliseconds since 1970.
   */
  now() {
    return Date.now();
  }
}

/**
 * A clock we control by hand, so tests replay the same story with the same times every run.
 */
export class FakeClock implements Clock {
  private elapsedMs = 0;
  /**
   * Reads the current fake time.
   *
   * @returns Milliseconds since the clock started.
   */
  now() {
    return this.elapsedMs;
  }
  /**
   * Moves the fake time forward.
   *
   * @param ms - How many milliseconds to add.
   */
  advance(ms: number) {
    this.elapsedMs += ms;
  }
}

/** One Participant as the mock stores them: the same fields everyone may see. */
type Person = z.infer<typeof ParticipantView>;
/** Like `Omit`, but applied to each member of a union separately, so every event keeps its own fields. */
type DistributiveOmit<Union, Key extends keyof Union> = Union extends unknown
  ? Omit<Union, Key>
  : never;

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
  /** When the current stage's Deadline falls, or null when it has none. A Deadline never moves the stage on by itself. */
  private deadlineAt: number | null = null;
  private people: Person[] = [];
  private log: Delta[] = [];
  /** Which public id each session ID maps to. A session ID is a secret (the visitor's cookie), so everyone else sees only the public id, such as "p2". */
  private readonly publicIds = new Map<string, string>();
  /** Sessions the Admin removed; they may not join again. */
  private readonly removedViewers = new Set<string>();
  /** Sessions whose place a Bot has taken over; they may not come back. */
  private readonly replacedViewers = new Set<string>();
  /** The last time each Participant (by public id) was heard from, for the grace period. */
  private readonly lastSeen = new Map<string, number>();
  /** The Auction, once it has started. */
  private auction: MockAuction | null = null;
  /** The League Phase, once it has started. */
  private league: MockLeague | null = null;
  /** The Eliminators, once they have started. */
  private eliminators: MockEliminators | null = null;
  /** The Awards, once the Admin has moved the Lobby to them. */
  private awards: AwardsView | null = null;
  /** Each Participant's own Playing XI, private to them (only whether it is Locked is public). */
  private readonly xis = new Map<string, YourXi>();
  /** True once the Franchises have been handed out to everyone (the Deadline passed, or the Admin moved on early). */
  private settled = false;
  /** True once no humans remain. */
  private ended = false;
  /** How many people have ever joined, so public ids are never reused. */
  private joinedCount = 0;

  /**
   * @param clock - The clock used to time-stamp events. Defaults to a new {@link FakeClock}.
   * @param code - The six-character Lobby code shown to everyone.
   * @param timing - Standard or Relaxed Deadlines, chosen when the Lobby was created.
   * @param random - Picks a number from 0 up to but not including 1, to choose a random free Franchise for anyone who misses the Deadline.
   */
  constructor(
    private readonly clock: Clock = new FakeClock(),
    private readonly code = "MOCK22",
    private readonly timing: Timing = "standard",
    private readonly random: () => number = Math.random,
  ) {
    void this.seed;
    void this.ratings;
  }

  /**
   * Gives a new Participant their public id and remembers which session it belongs to.
   *
   * @param viewer - The session ID that joined.
   * @returns The public id, such as "p3" (never reused).
   */
  private newPublicId(viewer: string): string {
    const id = this.nextId();
    this.publicIds.set(viewer, id);
    return id;
  }

  /**
   * Makes the next public id, which is never reused.
   *
   * @returns An id such as "p4".
   */
  private nextId(): string {
    this.joinedCount += 1;
    return `p${this.joinedCount}`;
  }

  /**
   * Hands out the Franchises once the Deadline has passed: first a random free one to every human who has not Locked,
   * then Bots claim the rest, so humans always come first. It never moves the Lobby on; only the Admin does that.
   */
  private settleSelection() {
    if (this.phase !== "franchise-selection" || this.settled || !this.deadlinePassed()) return;
    for (const person of this.people) {
      if (!person.isBot && !person.locked) this.lockFor(person, this.randomFreeFranchise());
    }
    this.botsClaimTheRest();
  }

  /**
   * Gives every Bot without a Franchise one, then adds a new Bot for each Franchise still free, so there are always ten.
   * Called only when every human has Locked.
   */
  private botsClaimTheRest() {
    for (const person of this.people) {
      if (person.isBot && !person.locked) this.lockFor(person, this.randomFreeFranchise());
    }
    for (const franchise of this.freeFranchises()) {
      const bot: Person = {
        id: this.nextId(),
        name: `${franchise} Bot`,
        franchise,
        locked: true,
        isAdmin: false,
        isBot: true,
        purseLakh: PURSE_LAKH,
        squad: [],
        xiLocked: false,
      };
      this.people.push(bot);
      this.emit({ type: "joined", participant: { ...bot } });
    }
    this.settled = true;
  }

  /**
   * Lists the Franchises nobody holds yet.
   *
   * @returns Their codes, in the usual order.
   */
  private freeFranchises(): string[] {
    const held = new Set(this.people.map((person) => person.franchise));
    return FRANCHISE_CODES.filter((code) => !held.has(code));
  }

  /**
   * Picks one free Franchise at random.
   *
   * @returns Its code.
   */
  private randomFreeFranchise(): string {
    const free = this.freeFranchises();
    return free[Math.floor(this.random() * free.length)];
  }

  /**
   * Locks a Franchise for a Participant and tells everyone.
   *
   * @param person - Who gets it.
   * @param franchise - Its code.
   */
  private lockFor(person: Person, franchise: string) {
    person.franchise = franchise;
    person.locked = true;
    this.emit({ type: "locked", id: person.id, franchise });
  }

  /**
   * Locks a Playing XI for a Participant and tells everyone that it is Locked (never what is in it).
   *
   * @param person - Whose XI.
   * @param picks - The XI in batting order, the Impact Player and the armbands.
   * @param auto - True when the server picked it.
   */
  private lockXiFor(person: Person, picks: XiPicks, auto: boolean) {
    const { xi, impactPlayer, captain, viceCaptain } = picks;
    this.xis.set(person.id, { xi, impactPlayer, captain, viceCaptain, locked: true });
    person.xiLocked = true;
    this.emit({ type: "xiLocked", id: person.id, auto });
  }

  /**
   * In the Playing XI Phase, picks an XI for every Bot straight away and for every human once the Deadline has passed.
   * It never moves the Lobby on; only the Admin does that.
   */
  private settleXis() {
    if (this.phase !== "playing-xi") return;
    const pastDeadline = this.deadlinePassed();
    for (const person of this.people) {
      if (person.xiLocked || !(person.isBot || pastDeadline)) continue;
      const pick =
        this.xis.get(person.id) ??
        autoPickXi(
          person.squad.map((entry) => entry.cricketer),
          hiddenRatingsOf,
        );
      if (pick) this.lockXiFor(person, pick, true);
    }
  }

  /**
   * Says whether every human has Locked a Playing XI, or the Deadline has passed (when the missing ones are picked for them).
   *
   * @returns True when the Admin may move on to the League Phase.
   */
  private xisSettled(): boolean {
    return this.deadlinePassed() || this.people.every((person) => person.isBot || person.xiLocked);
  }

  /**
   * Every Franchise's team list, taken from the Playing XIs that were Locked.
   *
   * @returns One entry per Franchise that has a complete team list.
   */
  private leagueEntries(): LeagueEntry[] {
    return this.people.flatMap((person) => {
      const pick = this.xis.get(person.id);
      return person.franchise && pick
        ? [{ franchise: person.franchise, xi: pick.xi, impactPlayer: pick.impactPlayer }]
        : [];
    });
  }

  /**
   * Starts the League Phase: every Franchise's team list (picking one for anyone without) goes to the League, whose
   * clock starts now.
   */
  private startLeague() {
    this.settleXis();
    this.league = new MockLeague(this.code, this.leagueEntries());
    this.league.start(this.clock.now());
  }

  /**
   * Starts the Eliminators for the four Franchises at the top of the final League table.
   */
  private startEliminators() {
    const league = this.league;
    if (!league) return;
    const seeds = qualifiersOf(leagueTable(FRANCHISE_CODES, league.view().revealed));
    this.eliminators = new MockEliminators(
      this.code,
      this.leagueEntries(),
      seeds,
      () =>
        new Set(
          this.people.flatMap((person) =>
            !person.isBot && person.franchise ? [person.franchise] : [],
          ),
        ),
    );
    this.recordEliminators(this.eliminators.start(this.clock.now()));
  }

  /**
   * Works out the Awards from every match of the season.
   *
   * @returns The Awards as everyone sees them.
   */
  private buildAwards(): AwardsView {
    const squadMembers = this.people.flatMap((person) =>
      person.franchise
        ? person.squad.map((entry) => ({ franchiseId: person.franchise as string, entry }))
        : [],
    );
    const roster: RosterEntry[] = squadMembers.map(({ franchiseId, entry }) => ({
      id: entry.cricketer.id,
      name: entry.cricketer.name,
      franchiseId,
      pricePaidLakh: entry.priceLakh,
    }));
    const players = squadMembers.map(({ franchiseId, entry }) => ({
      id: entry.cricketer.id,
      franchiseId,
      uncapped: !entry.cricketer.capped && entry.cricketer.country === HOME_COUNTRY,
      pricePaidLakh: entry.priceLakh,
      armband: this.armbandOf(entry.cricketer.id),
    }));
    const matches = [
      ...(this.league?.seasonMatches() ?? []),
      ...(this.eliminators?.seasonMatches() ?? []),
    ];
    return awardsViewOf(
      computeAwards(matches, players),
      roster,
      this.eliminators?.champion() ?? "",
    );
  }

  /**
   * Says which armband a Cricketer wears in the Playing XI that took them.
   *
   * @param id - The Cricketer's id.
   * @returns "captain", "viceCaptain", or undefined for neither.
   */
  private armbandOf(id: string): AwardPlayer["armband"] {
    const picks = [...this.xis.values()];
    if (picks.some((pick) => pick.captain === id)) return "captain";
    return picks.some((pick) => pick.viceCaptain === id) ? "viceCaptain" : undefined;
  }

  /**
   * Records what happened in the Eliminators.
   *
   * @param happenings - What happened, oldest first, each with the moment it was due.
   */
  private recordEliminators(happenings: EliminatorHappening[]) {
    for (const { at, change } of happenings) this.emit(change, at);
  }

  /**
   * Checks whether every human has Locked a Franchise. Bots are not waited for.
   *
   * @returns True when no human is still choosing.
   */
  private everyoneLocked(): boolean {
    return this.people.every((person) => person.isBot || person.locked);
  }

  /**
   * Notes that a viewer was just heard from, so their grace period starts again.
   *
   * @param viewer - The viewer's session ID.
   */
  private touch(viewer: string) {
    const id = this.publicIds.get(viewer);
    if (id) this.lastSeen.set(id, this.clock.now());
  }

  /**
   * Says whether people can still join, be removed or simply leave: from creation until the Bots have filled the free
   * Franchises. That is the first stage and Franchise selection before its Deadline settles (the Lobby phase lasts only
   * until the first person joins).
   *
   * @returns True while the Lobby is still gathering its Participants.
   */
  private isGathering(): boolean {
    return this.phase === "lobby" || (this.phase === "franchise-selection" && !this.settled);
  }

  /**
   * Moves the Lobby into a stage: sets its Deadline, tells everyone and starts whatever that stage runs.
   *
   * @param next - The stage to enter.
   */
  private enterPhase(next: Phase) {
    this.phase = next;
    const seconds = deadlineSeconds(next, this.timing);
    this.deadlineAt = seconds === null ? null : this.clock.now() + seconds * MS_PER_SECOND;
    // The read-only period after the Awards does not stretch with Relaxed timing: it is always thirty minutes.
    if (next === "awards") this.deadlineAt = this.clock.now() + AWARDS_READ_ONLY_MS;
    this.emit({ type: "phase", phase: next, deadlineAt: this.deadlineAt });
    if (next === "playing-xi") this.settleXis();
    if (next === "league") this.startLeague();
    if (next === "eliminators") this.startEliminators();
    if (next === "awards") this.awards = this.buildAwards();
    if (next === "auction") {
      this.auction = new MockAuction(
        this.code,
        this.people.map((person) => person.id),
      );
      this.record(this.auction.start(this.clock.now()));
    }
  }

  /**
   * Takes a Participant out of the human seats. While the Lobby is still gathering (before the Auction) their place is simply freed; afterwards a Bot
   * takes it over for good and their session may never return. If they were the Admin, another human becomes Admin;
   * if no humans remain, the Lobby ends.
   *
   * @param person - Who is going.
   */
  private drop(person: Person) {
    const sessions = [...this.publicIds]
      .filter(([, id]) => id === person.id)
      .map(([session]) => session);
    for (const session of sessions) this.publicIds.delete(session);
    if (this.isGathering()) {
      this.people = this.people.filter((other) => other.id !== person.id);
      this.emit({ type: "left", id: person.id });
    } else {
      person.isBot = true;
      for (const session of sessions) this.replacedViewers.add(session);
      this.emit({ type: "botTookOver", id: person.id });
    }
    this.passAdminOn(person);
  }

  /**
   * If the person going was the Admin, hands the role to the first human left (never a Bot) and says so. If no human is
   * left at all, the Lobby ends. The Lobby ends as soon as the last human is replaced, as `docs/game-flow.md` draws
   * it; the spec's five minutes with nobody connected is covered by the 60 second grace period coming first.
   *
   * @param person - Who has just gone.
   */
  private passAdminOn(person: Person) {
    const heir = this.people.find((other) => !other.isBot);
    if (person.isAdmin && heir) {
      person.isAdmin = false;
      heir.isAdmin = true;
      this.emit({ type: "adminChanged", id: heir.id });
    }
    if (!heir && this.people.length > 0) this.ended = true;
  }

  /**
   * The one gate every ask passes through: replaces anyone who has been away too long, then says whether this viewer is
   * barred. Someone a Bot replaced is told that, even if the Lobby has since ended; anyone else learns the Lobby has ended. A viewer who gets through is marked as heard from.
   *
   * @param viewer - The viewer's session ID.
   * @returns Why they are barred, or null when they may carry on.
   */
  private admit(viewer: string): "replaced" | "ended" | null {
    this.sweep();
    this.settleSelection();
    this.settleXis();
    if (this.auction) this.record(this.auction.advanceTo(this.clock.now()));
    for (const { at, match } of this.league?.advanceTo(this.clock.now()) ?? []) {
      this.emit({ type: "matchRevealed", match }, at);
    }
    this.recordEliminators(this.eliminators?.advanceTo(this.clock.now()) ?? []);
    this.recordEliminators(this.eliminators?.settleIfNoHumans(this.clock.now()) ?? []);
    if (this.phase === "awards" && this.deadlinePassed()) this.ended = true;
    if (this.replacedViewers.has(viewer)) return "replaced";
    if (this.ended) return "ended";
    this.touch(viewer);
    this.checkSkip();
    this.checkEliminatorSkip();
    return null;
  }

  /**
   * Skips to the final League table once more than half of the humans present have voted for it. Bots do not vote and
   * humans who have been away do not count, either way.
   */
  private checkSkip() {
    const league = this.league;
    if (!league || league.finished) return;
    const now = this.clock.now();
    const present = this.people.filter(
      (person) =>
        !person.isBot && now - (this.lastSeen.get(person.id) ?? -Infinity) <= PRESENT_WITHIN_MS,
    );
    const votes = present.filter((person) => league.hasVoted(person.id)).length;
    if (!isMajority(votes, present.length)) return;
    for (const { at, match } of league.skipToEnd(now))
      this.emit({ type: "matchRevealed", match }, at);
  }

  /**
   * Skips the Eliminators match under way once every human Participant in it has voted for that. Bots do not vote, and a
   * human whose place a Bot has taken no longer counts. A match with no humans in it cannot be skipped.
   */
  private checkEliminatorSkip() {
    const match = this.eliminators?.current();
    if (!match) return;
    const voters = humansInMatch(match, this.people);
    if (voters.length === 0 || !voters.every((person) => match.skipVotes.includes(person.id)))
      return;
    this.recordEliminators(this.eliminators?.skipNow(this.clock.now()) ?? []);
  }

  /**
   * Replaces anyone who has been away longer than the grace period. Runs whenever anyone asks anything, because the
   * mock has no background timer.
   */
  private sweep() {
    const now = this.clock.now();
    for (const person of [...this.people]) {
      if (person.isBot) continue;
      const seen = this.lastSeen.get(person.id);
      if (seen !== undefined && now - seen > RECONNECT_GRACE_MS) this.drop(person);
    }
  }

  /**
   * Checks whether the current stage's Deadline has passed.
   *
   * @returns True when there is a Deadline and the clock is past it.
   */
  private deadlinePassed(): boolean {
    return this.deadlineAt !== null && this.clock.now() >= this.deadlineAt;
  }

  /** The number of the latest event (0 when nothing has happened yet). */
  private get seq() {
    return this.log.length;
  }

  /**
   * Adds one event to the numbered log, stamped with the current time.
   *
   * @param change - The event, without its number and time.
   * @param at - When it happened; defaults to now.
   */
  private emit(change: DistributiveOmit<Delta, "seq" | "at">, at = this.clock.now()) {
    this.log.push({ ...change, seq: this.seq + 1, at } as Delta);
  }

  /**
   * Records what happened in the Auction. A sale takes the price out of the winner's Purse and puts the Cricketer in their
   * Squad.
   *
   * @param events - What happened, oldest first, each with the moment it was due.
   */
  private record(events: AuctionEvent[]) {
    for (const { at, change } of events) {
      this.emit(change, at);
    }
    // The Auction keeps the books; the Participants' public Purse and Squad follow it.
    for (const person of this.people) {
      if (!this.auction) break;
      person.purseLakh = this.auction.purseOf(person.id);
      person.squad = this.auction.squadOf(person.id);
    }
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
    const barred = this.admit(viewer);
    if (barred === "ended") return { ok: false, error: "lobby_ended" };
    if (barred) return { ok: false, error: barred };
    const myId = this.publicIds.get(viewer);
    const me = this.people.find((person) => person.id === myId);

    if (cmd.type === "join") {
      if (me) return { ok: false, error: "already_joined" };
      if (this.removedViewers.has(viewer)) return { ok: false, error: "removed" };
      if (!this.isGathering()) return { ok: false, error: "lobby_started" };
      if (this.people.length >= MAX_PARTICIPANTS) return { ok: false, error: "lobby_full" };
      if (!isNameAllowed(cmd.name)) return { ok: false, error: "name_not_allowed" };
      if (this.people.some((person) => person.name.toLowerCase() === cmd.name.toLowerCase()))
        return { ok: false, error: "name_taken" };
      const person: Person = {
        id: this.newPublicId(viewer),
        name: cmd.name,
        franchise: null,
        locked: false,
        isAdmin: this.people.length === 0,
        isBot: false,
        purseLakh: PURSE_LAKH,
        squad: [],
        xiLocked: false,
      };
      this.people.push(person);
      this.touch(viewer);
      this.emit({ type: "joined", participant: { ...person } });
      // Franchise selection starts as soon as the first person is in; friends can keep joining during it.
      if (this.phase === "lobby") this.enterPhase("franchise-selection");
      return { ok: true, seq: this.seq };
    }
    if (!me) return { ok: false, error: "not_joined" };

    switch (cmd.type) {
      case "lock": {
        if (this.phase !== "franchise-selection") return { ok: false, error: "wrong_phase" };
        if (!FRANCHISE_CODES.includes(cmd.franchise))
          return { ok: false, error: "invalid_command" };
        if (this.deadlinePassed()) return { ok: false, error: "too_late" };
        if (me.locked) return { ok: false, error: "already_locked" };
        if (
          this.people.some(
            (person) => person.id !== me.id && person.locked && person.franchise === cmd.franchise,
          )
        )
          return { ok: false, error: "franchise_taken" };
        this.lockFor(me, cmd.franchise);
        return { ok: true, seq: this.seq };
      }
      case "setXI": {
        if (this.phase !== "playing-xi") return { ok: false, error: "wrong_phase" };
        if (this.deadlinePassed()) return { ok: false, error: "too_late" };
        if (me.xiLocked) return { ok: false, error: "already_locked" };
        const refusal = checkXi(
          me.squad.map((entry) => entry.cricketer),
          cmd,
          (id) => hiddenRatingsOf(id).bowling,
        );
        if (refusal) return { ok: false, error: refusal };
        this.lockXiFor(me, cmd, false);
        return { ok: true, seq: this.seq };
      }
      case "unlock": {
        if (this.phase === "playing-xi") {
          if (this.deadlinePassed()) return { ok: false, error: "too_late" };
          if (!me.xiLocked) return { ok: false, error: "not_locked" };
          me.xiLocked = false;
          const draft = this.xis.get(me.id);
          if (draft) this.xis.set(me.id, { ...draft, locked: false });
          this.emit({ type: "xiUnlocked", id: me.id });
          return { ok: true, seq: this.seq };
        }
        if (this.phase !== "franchise-selection") return { ok: false, error: "wrong_phase" };
        if (this.deadlinePassed()) return { ok: false, error: "too_late" };
        if (!me.locked) return { ok: false, error: "not_locked" };
        me.locked = false;
        me.franchise = null;
        this.emit({ type: "unlocked", id: me.id });
        return { ok: true, seq: this.seq };
      }
      case "advance": {
        if (!me.isAdmin) return { ok: false, error: "not_admin" };
        const next = nextPhase(this.phase);
        if (!next) return { ok: false, error: "wrong_phase" };
        if (
          this.phase === "franchise-selection" &&
          !this.everyoneLocked() &&
          !this.deadlinePassed()
        )
          return { ok: false, error: "not_ready" };
        if (this.phase === "auction" && !this.auction?.view().finished) {
          return { ok: false, error: "not_ready" };
        }
        if (this.phase === "playing-xi" && !this.xisSettled())
          return { ok: false, error: "not_ready" };
        if (this.phase === "league" && !this.league?.finished)
          return { ok: false, error: "not_ready" };
        if (this.phase === "eliminators" && !this.eliminators?.champion())
          return { ok: false, error: "not_ready" };
        if (this.phase === "franchise-selection" && !this.settled) this.botsClaimTheRest();
        this.enterPhase(next);
        return { ok: true, seq: this.seq };
      }
      case "remove": {
        if (!me.isAdmin) return { ok: false, error: "not_admin" };
        if (!this.isGathering()) return { ok: false, error: "wrong_phase" };
        if (cmd.id === me.id || !this.people.some((person) => person.id === cmd.id))
          return { ok: false, error: "no_such_participant" };
        this.people = this.people.filter((person) => person.id !== cmd.id);
        for (const [session, publicId] of this.publicIds) {
          if (publicId !== cmd.id) continue;
          this.publicIds.delete(session);
          this.removedViewers.add(session);
        }
        this.emit({ type: "removed", id: cmd.id });
        return { ok: true, seq: this.seq };
      }
      case "leave": {
        this.drop(me);
        return { ok: true, seq: this.seq };
      }
      case "bid": {
        if (this.phase !== "auction" || !this.auction) return { ok: false, error: "wrong_phase" };
        const placed = this.auction.bid(me.id, cmd.lot, cmd.amountLakh, this.clock.now());
        if (!placed.ok) return placed;
        this.record([placed.event]);
        return { ok: true, seq: this.seq };
      }
      case "voteSkip": {
        if (this.phase === "eliminators") return this.voteToSkipEliminator(me);
        if (this.phase !== "league" || !this.league || this.league.finished)
          return { ok: false, error: "wrong_phase" };
        if (this.league.vote(me.id)) this.emit({ type: "skipVoted", id: me.id });
        this.checkSkip();
        return { ok: true, seq: this.seq };
      }
    }
  }

  /**
   * Handles a vote to skip the Eliminators match under way.
   *
   * @param me - Who is voting.
   * @returns `ok`, or why the vote was refused.
   */
  private voteToSkipEliminator(me: Person): CommandResult {
    const match = this.eliminators?.current();
    if (!match) return { ok: false, error: "wrong_phase" };
    if (me.franchise !== match.home && me.franchise !== match.away)
      return { ok: false, error: "not_in_match" };
    if (this.eliminators?.vote(me.id))
      this.emit({ type: "eliminatorSkipVoted", number: match.number, id: me.id });
    this.checkEliminatorSkip();
    return { ok: true, seq: this.seq };
  }

  /**
   * Connects or reconnects a viewer.
   *
   * @param viewer - The viewer's session ID.
   * @param lastSeq - The last event number the viewer saw, if any.
   * @returns The events they missed (in order), or a full snapshot if they have no valid number.
   */
  connect(viewer: string, lastSeq?: number): Resume {
    const barred = this.admit(viewer);
    if (barred) return { kind: barred };
    if (lastSeq !== undefined && lastSeq >= 0 && lastSeq <= this.seq) {
      return {
        kind: "deltas",
        deltas: this.log.filter((delta) => delta.seq > lastSeq),
        serverNow: this.clock.now(),
      };
    }
    const snapshot: Snapshot = {
      v: 1,
      seq: this.seq,
      code: this.code,
      timing: this.timing,
      capacity: MAX_PARTICIPANTS,
      deadlineAt: this.deadlineAt,
      serverNow: this.clock.now(),
      you: this.publicIds.get(viewer) ?? null,
      phase: this.phase,
      auction: this.auction?.view() ?? null,
      participants: this.people.map((person) => ({ ...person })),
      league: this.league?.view() ?? null,
      eliminators: this.eliminators?.view() ?? null,
      awards: this.awards,
      yourXi: this.xis.get(this.publicIds.get(viewer) ?? "") ?? null,
    };
    return { kind: "snapshot", snapshot };
  }
}
