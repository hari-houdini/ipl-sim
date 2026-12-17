import { ELIMINATOR_MATCH_MS, ELIMINATOR_STAGES } from "../game/eliminators.const";
import type { LeagueEntry } from "../game/league.schema";
import { VENUES } from "../game/venue.const";
import { deriveMatchSeed, simulateMatch } from "../match/match.engine";
import type { MatchLog, MatchSide, Side } from "../match/match.types";
import { deriveCondensedEvents } from "../match/match-derived.engine";
import type { CondensedEvent, SeasonMatch } from "../match/match-stats.schema";
import {
  EliminatorEventView,
  type EliminatorHappening,
  type EliminatorMatchView,
  type EliminatorResult,
  type EliminatorsView,
} from "../protocol/protocol.schema";
import { matchSidesOf } from "./mock-league.adapter";
import { cricketerNameOf } from "./mock-pool.const";

/**
 * The match that is being shown right now. It is the mock's own bookkeeping and holds the view that is changed in place
 * as events are revealed, so it is an interface rather than a schema.
 */
interface LiveMatch {
  /** Its entry in the list everyone sees. */
  view: EliminatorMatchView;
  /** When it started on the server's clock. */
  startedAt: number;
  /** Every condensed event, ready to be revealed. */
  events: EliminatorEventView[];
  /** When each event is revealed, in milliseconds after the match started. */
  times: number[];
  /** How the match ends. */
  result: EliminatorResult;
  /** The Franchise that lost. */
  loser: string;
}

/**
 * Swaps the ids in a condensed event for names and Franchise codes, so it can be shown to everyone. The caller parses
 * the result with the view schema, which drops anything it does not list, so nothing hidden can slip through.
 *
 * @param event - The condensed event from the match log.
 * @param codeOf - Which Franchise bats or wins on a side.
 * @param battingCode - Which Franchise bats in an innings.
 * @returns The same event with names instead of ids.
 */
function namedEvent(
  event: CondensedEvent,
  codeOf: (side: Side) => string,
  battingCode: (innings: number) => string,
): EliminatorEventView {
  switch (event.kind) {
    case "milestone":
      return {
        kind: "milestone",
        innings: event.innings,
        over: event.over,
        team: battingCode(event.innings),
        name: cricketerNameOf(event.playerId),
        runs: event.runs,
        balls: event.balls,
      };
    case "wicket":
      return {
        kind: "wicket",
        innings: event.innings,
        over: event.over,
        team: battingCode(event.innings),
        name: cricketerNameOf(event.playerId),
        dismissal: event.dismissal,
        bowler: event.bowlerId && cricketerNameOf(event.bowlerId),
        teamRuns: event.teamRuns,
        teamWickets: event.teamWickets,
      };
    case "overSummary":
      return {
        kind: "overSummary",
        innings: event.innings,
        over: event.over,
        team: battingCode(event.innings),
        runs: event.runs,
        wickets: event.wickets,
        teamRuns: event.teamRuns,
        teamWickets: event.teamWickets,
      };
    case "result":
      return {
        kind: "result",
        winner: codeOf(event.winner),
        margin: event.margin,
        manOfTheMatch: cricketerNameOf(event.manOfTheMatch),
      };
  }
}

/**
 * The mock's Eliminators: Qualifier 1, the Eliminator, Qualifier 2 and the Final, one after another. Each match is
 * simulated when it starts, and its events are revealed on the server's clock, so everyone sees the same moments. The
 * mock has no timer, so it catches up whenever it is asked.
 */
export class MockEliminators {
  /** Every Franchise's team sheet, by Franchise code. */
  private readonly sides: Map<string, MatchSide>;
  /** The matches started so far, as everyone sees them. */
  private readonly matches: EliminatorMatchView[] = [];
  /** The match being shown right now, or null between matches. */
  private live: LiveMatch | null = null;
  /** Every match played so far with its log, for the Awards. */
  private readonly played: SeasonMatch[] = [];
  /** The Franchises that can still win the Eliminators. */
  private readonly alive: Set<string>;
  /** Who won and who lost each match that is over, by stage. */
  private readonly outcomes = new Map<string, { winner: string; loser: string }>();

  /**
   * @param code - The Lobby code, which seeds every match.
   * @param entries - Every Franchise's team list.
   * @param seeds - The four Franchises that qualified, best first.
   * @param humanFranchises - Says which Franchises a human (not a Bot) runs right now.
   */
  constructor(
    private readonly code: string,
    entries: readonly LeagueEntry[],
    private readonly seeds: readonly string[],
    private readonly humanFranchises: () => ReadonlySet<string>,
  ) {
    this.sides = matchSidesOf(entries);
    this.alive = new Set(seeds);
  }

  /**
   * Plays a match and prepares what everyone will see of it.
   *
   * @param number - Which match of the four.
   * @param stage - Its stage.
   * @param home - The home Franchise.
   * @param away - The away Franchise.
   * @param startedAt - When it starts.
   * @returns The live match.
   */
  private play(
    number: EliminatorMatchView["number"],
    stage: EliminatorMatchView["stage"],
    home: string,
    away: string,
    startedAt: number,
  ): LiveMatch {
    const log: MatchLog = simulateMatch({
      home: this.sides.get(home) as MatchSide,
      away: this.sides.get(away) as MatchSide,
      venue: { pitch: VENUES[home].pitch },
      seed: deriveMatchSeed(`mock-secret-seed|${this.code}`, `eliminators-${number}`),
    });
    this.played.push({
      stage: stage === "qualifier-1" || stage === "qualifier-2" ? "qualifier" : stage,
      log,
    });
    const codeOf = (side: Side) => (side === "home" ? home : away);
    const battingSides = new Map<number, Side>(
      log.events.flatMap((event) =>
        event.type === "inningsStart" ? [[event.innings, event.batting] as const] : [],
      ),
    );
    const battingCode = (innings: number) => codeOf(battingSides.get(innings) ?? "home");
    const events = deriveCondensedEvents(log).map((event) =>
      EliminatorEventView.parse(namedEvent(event, codeOf, battingCode)),
    );
    const winner = codeOf(log.result.winner);
    const view: EliminatorMatchView = {
      number,
      stage,
      home,
      away,
      events: [],
      result: null,
      skipVotes: [],
    };
    this.matches.push(view);
    return {
      view,
      startedAt,
      events,
      times: events.map((_event, index) =>
        Math.round(((index + 1) * ELIMINATOR_MATCH_MS) / events.length),
      ),
      result: { winner, margin: log.result.margin },
      loser: winner === home ? away : home,
    };
  }

  /**
   * Works out who plays the next match from how the earlier ones ended: the top two meet in Qualifier 1, the next two in
   * the Eliminator, then the loser of Qualifier 1 meets the winner of the Eliminator, and the two winners meet in the Final.
   *
   * @param stage - The stage about to be played.
   * @returns The home and away Franchises.
   */
  private pairingOf(stage: EliminatorMatchView["stage"]): { home: string; away: string } {
    const result = (earlier: string) =>
      this.outcomes.get(earlier) as { winner: string; loser: string };
    switch (stage) {
      case "qualifier-1":
        return { home: this.seeds[0], away: this.seeds[1] };
      case "eliminator":
        return { home: this.seeds[2], away: this.seeds[3] };
      case "qualifier-2":
        return { home: result("qualifier-1").loser, away: result("eliminator").winner };
      case "final":
        return { home: result("qualifier-1").winner, away: result("qualifier-2").winner };
    }
  }

  /**
   * Starts the next match, if there is one.
   *
   * @param at - When it starts.
   * @returns What happened, oldest first.
   */
  private begin(at: number): EliminatorHappening[] {
    const number = this.matches.length + 1;
    const stage = ELIMINATOR_STAGES[number - 1];
    if (!stage) return [];
    const { home, away } = this.pairingOf(stage);
    const match = this.play(number as EliminatorMatchView["number"], stage, home, away, at);
    const started: EliminatorHappening = {
      at,
      change: { type: "eliminatorStarted", number: match.view.number, stage, home, away },
    };
    const humans = this.humanFranchises();
    if (![...this.alive].some((franchise) => humans.has(franchise))) {
      // No human is left to watch, so the match is settled without being shown.
      return [started, this.end(match, at, true), ...this.begin(at)];
    }
    this.live = match;
    return [started];
  }

  /**
   * Ends a match: records the result, knocks the loser out when that is the rule, and says so.
   *
   * @param match - The match.
   * @param at - When it ended.
   * @param silent - True when it was settled without being shown.
   * @returns What happened.
   */
  private end(match: LiveMatch, at: number, silent: boolean): EliminatorHappening {
    match.view.result = match.result;
    this.outcomes.set(match.view.stage, { winner: match.result.winner, loser: match.loser });
    // A loss in the Eliminator or Qualifier 2 ends a Franchise's run; the loser of Qualifier 1 plays on.
    if (match.view.stage === "eliminator" || match.view.stage === "qualifier-2") {
      this.alive.delete(match.loser);
    }
    return {
      at,
      change: { type: "eliminatorEnded", number: match.view.number, result: match.result, silent },
    };
  }

  /**
   * Starts Qualifier 1.
   *
   * @param now - The server's clock, in milliseconds.
   * @returns What happened, oldest first.
   */
  start(now: number): EliminatorHappening[] {
    return this.begin(now);
  }

  /**
   * Reveals every event that is due by now, and ends the match when its time is up.
   *
   * @param now - The server's clock, in milliseconds.
   * @returns What happened, oldest first, each with the moment it was due.
   */
  advanceTo(now: number): EliminatorHappening[] {
    const happened: EliminatorHappening[] = [];
    for (let live = this.live; live; live = this.live) {
      const finishedAt = this.reveal(live, now, happened);
      if (finishedAt === null) break;
      happened.push(...this.begin(finishedAt));
    }
    return happened;
  }

  /**
   * Reveals the events of the live match that are due, and ends the match when its time is up.
   *
   * @param live - The match being shown.
   * @param now - The server's clock, in milliseconds.
   * @param happened - Where to add what happened.
   * @returns When the match ended, or null if it is still going.
   */
  private reveal(live: LiveMatch, now: number, happened: EliminatorHappening[]): number | null {
    while (
      live.view.events.length < live.events.length &&
      live.startedAt + live.times[live.view.events.length] <= now
    ) {
      const event = live.events[live.view.events.length];
      happened.push({
        at: live.startedAt + live.times[live.view.events.length],
        change: { type: "eliminatorEvent", number: live.view.number, event },
      });
      live.view.events.push(event);
    }
    if (now >= live.startedAt + ELIMINATOR_MATCH_MS) {
      happened.push(this.end(live, live.startedAt + ELIMINATOR_MATCH_MS, false));
      this.live = null;
      return live.startedAt + ELIMINATOR_MATCH_MS;
    }
    return null;
  }

  /**
   * The Franchise that won the Final.
   *
   * @returns Its code, or null until the Final is over.
   */
  champion(): string | null {
    return this.outcomes.get("final")?.winner ?? null;
  }

  /**
   * The match under way, if any.
   *
   * @returns Its view, or null between matches and once the Eliminators are over.
   */
  current(): EliminatorMatchView | null {
    return this.live?.view ?? null;
  }

  /**
   * Records a vote to skip the match under way.
   *
   * @param id - The voter's public id.
   * @returns True if this was their first vote for this match.
   */
  vote(id: string): boolean {
    const votes = this.live?.view.skipVotes;
    if (!votes || votes.includes(id)) return false;
    votes.push(id);
    return true;
  }

  /**
   * Ends the match under way without showing the rest of it when no human Franchise is left alive (for example because
   * the last human whose Franchise was still in the running has left), and settles the matches that remain.
   *
   * @param now - The server's clock, in milliseconds.
   * @returns What happened, oldest first.
   */
  settleIfNoHumans(now: number): EliminatorHappening[] {
    const live = this.live;
    const humans = this.humanFranchises();
    if (!live || [...this.alive].some((franchise) => humans.has(franchise))) return [];
    this.live = null;
    return [this.end(live, now, true), ...this.begin(now)];
  }

  /**
   * Collapses the match under way to its result straight away and starts the next one.
   *
   * @param now - The server's clock, in milliseconds.
   * @returns What happened, oldest first.
   */
  skipNow(now: number): EliminatorHappening[] {
    const live = this.live;
    if (!live) return [];
    this.live = null;
    return [this.end(live, now, false), ...this.begin(now)];
  }

  /**
   * Every Eliminators match played so far as the Awards count it.
   *
   * @returns The matches with their logs, in the order they were played.
   */
  seasonMatches(): SeasonMatch[] {
    return [...this.played];
  }

  /**
   * What everyone sees of the Eliminators so far.
   *
   * @returns The matches started so far.
   */
  view(): EliminatorsView {
    return {
      matches: this.matches.map((match) => ({
        ...match,
        events: [...match.events],
        skipVotes: [...match.skipVotes],
      })),
    };
  }
}
