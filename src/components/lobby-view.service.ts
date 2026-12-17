import { ACCELERATED_ROUND } from "../server/protocol/auction-rules.const";
import type {
  AuctionView,
  Delta,
  EliminatorMatchView,
  Snapshot,
  SquadEntry,
} from "../server/protocol/protocol.schema";
import { ALL_LOTS_DONE_TEXT } from "./auction-text.const";
import {
  eliminatorEventSentence,
  eliminatorResultSentence,
  eliminatorStageName,
} from "./eliminator-text.service";
import { resultSentence } from "./league-text.service";
import { formatLakh } from "./money.service";

/** The Auction before any Lot has opened, for a client that missed its start. */
const EMPTY_AUCTION: AuctionView = {
  lot: null,
  lotsDone: 0,
  lotsTotal: 0,
  finished: false,
  lastResult: null,
  upcoming: [],
};

/**
 * Adds a Cricketer to someone's Squad and takes what it cost out of their Purse.
 *
 * @param person - The Participant.
 * @param entry - The Cricketer, the price and whether the server auto-filled them.
 * @returns The Participant with their new Squad and Purse.
 */
function withCricketer(person: Snapshot["participants"][number], entry: SquadEntry) {
  return {
    ...person,
    purseLakh: person.purseLakh - entry.priceLakh,
    squad: [...person.squad, entry],
  };
}

/**
 * Brings a snapshot up to date by applying the events that came after it, in order.
 *
 * @param snapshot - The Lobby as last seen.
 * @param deltas - The events received since, oldest first.
 * @returns The updated snapshot, or null when an event is missing from the sequence (ask for a fresh snapshot).
 */
export function applyDeltas(snapshot: Snapshot, deltas: Delta[]): Snapshot | null {
  let current = snapshot;
  for (const delta of deltas) {
    if (delta.seq <= current.seq) continue;
    if (delta.seq !== current.seq + 1) return null;
    // Your own XI is private, so its Lock comes with a fresh snapshot instead of an event.
    if (delta.type === "xiLocked" && delta.id === current.you) return null;
    // The Awards are worked out when the Lobby moves to them, so they come with a fresh snapshot.
    if (delta.type === "phase" && delta.phase === "awards") return null;
    current = { ...applyOne(current, delta), seq: delta.seq };
  }
  return current;
}

/**
 * Applies one event to a snapshot.
 *
 * @param snapshot - The Lobby before the event.
 * @param delta - The event.
 * @returns The Lobby after the event (its sequence number is set by the caller).
 */
function applyOne(snapshot: Snapshot, delta: Delta): Snapshot {
  const { participants } = snapshot;
  switch (delta.type) {
    case "joined":
      return { ...snapshot, participants: [...participants, delta.participant] };
    case "left":
    case "removed":
      return { ...snapshot, participants: participants.filter((person) => person.id !== delta.id) };
    case "botTookOver":
      return {
        ...snapshot,
        participants: participants.map((person) =>
          person.id === delta.id ? { ...person, isBot: true } : person,
        ),
      };
    case "lotOpened":
      return {
        ...snapshot,
        auction: {
          ...(snapshot.auction ?? EMPTY_AUCTION),
          lot: delta.lot,
          upcoming: delta.upcoming,
          // The accelerated round adds Lots, and a client that missed the start does not know the total yet.
          lotsTotal: Math.max(snapshot.auction?.lotsTotal ?? 0, delta.lot.lot),
        },
      };
    case "bid":
      return {
        ...snapshot,
        auction: snapshot.auction?.lot
          ? {
              ...snapshot.auction,
              lot: {
                ...snapshot.auction.lot,
                currentBidLakh: delta.amountLakh,
                leaderId: delta.bidderId,
                nextBidLakh: delta.nextBidLakh,
                endsAt: delta.endsAt,
              },
            }
          : snapshot.auction,
      };
    case "lotClosed":
      return {
        ...snapshot,
        auction: snapshot.auction
          ? {
              ...snapshot.auction,
              lotsDone: snapshot.auction.lotsDone + 1,
              lastResult: {
                lot: delta.lot,
                cricketerName: delta.cricketerName,
                cricketer: delta.cricketer,
                winnerId: delta.winnerId,
                amountLakh: delta.amountLakh,
              },
            }
          : snapshot.auction,
        participants: participants.map((person) =>
          person.id === delta.winnerId && delta.amountLakh
            ? withCricketer(person, {
                cricketer: delta.cricketer,
                priceLakh: delta.amountLakh,
                autoFilled: false,
              })
            : person,
        ),
      };
    case "autoFilled":
      return {
        ...snapshot,
        participants: participants.map((person) =>
          person.id === delta.participantId
            ? withCricketer(person, {
                cricketer: delta.cricketer,
                priceLakh: delta.priceLakh,
                autoFilled: true,
              })
            : person,
        ),
      };
    case "xiLocked":
      return {
        ...snapshot,
        participants: participants.map((person) =>
          person.id === delta.id ? { ...person, xiLocked: true } : person,
        ),
      };
    case "xiUnlocked":
      return {
        ...snapshot,
        participants: participants.map((person) =>
          person.id === delta.id ? { ...person, xiLocked: false } : person,
        ),
        yourXi:
          delta.id === snapshot.you && snapshot.yourXi
            ? { ...snapshot.yourXi, locked: false }
            : snapshot.yourXi,
      };
    case "matchRevealed":
      return {
        ...snapshot,
        league: {
          matchesTotal: snapshot.league?.matchesTotal ?? delta.match.number,
          revealed: [...(snapshot.league?.revealed ?? []), delta.match],
          skipVotes: snapshot.league?.skipVotes ?? [],
        },
      };
    case "skipVoted":
      return snapshot.league
        ? {
            ...snapshot,
            league: {
              ...snapshot.league,
              skipVotes: [...snapshot.league.skipVotes.filter((id) => id !== delta.id), delta.id],
            },
          }
        : snapshot;
    case "eliminatorStarted":
      return {
        ...snapshot,
        eliminators: {
          matches: [
            ...(snapshot.eliminators?.matches ?? []),
            {
              number: delta.number,
              stage: delta.stage,
              home: delta.home,
              away: delta.away,
              events: [],
              result: null,
              skipVotes: [],
            },
          ],
        },
      };
    case "eliminatorEvent":
      return withEliminatorMatch(snapshot, delta.number, (match) => ({
        ...match,
        events: [...match.events, delta.event],
      }));
    case "eliminatorEnded":
      return withEliminatorMatch(snapshot, delta.number, (match) => ({
        ...match,
        result: delta.result,
      }));
    case "eliminatorSkipVoted":
      return withEliminatorMatch(snapshot, delta.number, (match) => ({
        ...match,
        skipVotes: [...match.skipVotes.filter((id) => id !== delta.id), delta.id],
      }));
    case "auctionFinished":
      return {
        ...snapshot,
        auction: snapshot.auction
          ? { ...snapshot.auction, lot: null, finished: true }
          : snapshot.auction,
      };
    case "adminChanged":
      return {
        ...snapshot,
        participants: participants.map((person) => ({
          ...person,
          isAdmin: person.id === delta.id,
        })),
      };
    case "locked":
      return {
        ...snapshot,
        participants: participants.map((person) =>
          person.id === delta.id ? { ...person, franchise: delta.franchise, locked: true } : person,
        ),
      };
    case "unlocked":
      return {
        ...snapshot,
        participants: participants.map((person) =>
          person.id === delta.id ? { ...person, franchise: null, locked: false } : person,
        ),
      };
    case "phase":
      return { ...snapshot, phase: delta.phase, deadlineAt: delta.deadlineAt, serverNow: delta.at };
  }
}

/**
 * Changes one Eliminators match in a snapshot and leaves the rest alone.
 *
 * @param snapshot - The Lobby before the change.
 * @param number - Which match (1 to 4).
 * @param change - Makes the new version of that match from the old one.
 * @returns The Lobby with the match changed.
 */
function withEliminatorMatch(
  snapshot: Snapshot,
  number: number,
  change: (match: EliminatorMatchView) => EliminatorMatchView,
): Snapshot {
  if (!snapshot.eliminators) return snapshot;
  return {
    ...snapshot,
    eliminators: {
      matches: snapshot.eliminators.matches.map((match) =>
        match.number === number ? change(match) : match,
      ),
    },
  };
}

/** The most result cards read out one by one; a longer run (such as after a skip) is summed up in one sentence. */
const MAX_CARDS_READ_OUT = 3;

/**
 * Writes the changes a screen reader should hear as one short sentence per change (Bots that fill the remaining Franchises are summed up in a single sentence).
 *
 * @param before - The Lobby before the events (used to find names of people who have gone).
 * @param deltas - The events just received, oldest first.
 * @returns For example "Bo joined. Ann was removed by the Admin."; empty when nothing is worth announcing.
 */
export function describeChanges(before: Snapshot, deltas: Delta[]): string {
  const names = new Map(before.participants.map((person) => [person.id, person.name]));
  const sentences: string[] = [];
  const cardSentences: string[] = [];
  const silentMatches = new Set(
    deltas.flatMap((delta) =>
      delta.type === "eliminatorEnded" && delta.silent ? [delta.number] : [],
    ),
  );
  const resultsRead = new Set(
    deltas.flatMap((delta) =>
      delta.type === "eliminatorEvent" && delta.event.kind === "result" ? [delta.number] : [],
    ),
  );
  let botsJoined = 0;
  let autoFilled = 0;
  let autoPicked = 0;
  for (const delta of deltas) {
    if (delta.type === "joined") {
      names.set(delta.participant.id, delta.participant.name);
      if (delta.participant.isBot) botsJoined += 1;
      else sentences.push(`${delta.participant.name} joined.`);
    } else if (delta.type === "lotOpened") {
      sentences.push(
        `Now on the block${delta.lot.set === ACCELERATED_ROUND ? ` (${ACCELERATED_ROUND})` : ""}: ${delta.lot.cricketer.name}, ${delta.lot.cricketer.role}, base price ${formatLakh(delta.lot.cricketer.basePriceLakh)}.`,
      );
    } else if (delta.type === "bid") {
      sentences.push(
        `${names.get(delta.bidderId) ?? "Someone"} bid ${formatLakh(delta.amountLakh)}.`,
      );
    } else if (delta.type === "lotClosed") {
      sentences.push(
        delta.winnerId && delta.amountLakh
          ? `${names.get(delta.winnerId) ?? "Someone"} bought ${delta.cricketerName} for ${formatLakh(delta.amountLakh)}.`
          : `${delta.cricketerName} went unsold.`,
      );
    } else if (delta.type === "matchRevealed") {
      const { match } = delta;
      cardSentences.push(
        `Match ${match.number}: ${resultSentence(match)} Man of the Match: ${match.manOfTheMatch}.`,
      );
    } else if (delta.type === "eliminatorStarted") {
      if (!silentMatches.has(delta.number)) {
        sentences.push(
          `${eliminatorStageName(delta.stage)} begins: ${delta.home} against ${delta.away}.`,
        );
      }
    } else if (delta.type === "eliminatorEvent") {
      sentences.push(eliminatorEventSentence(delta.event));
    } else if (delta.type === "eliminatorEnded") {
      // A skipped match has no result event, so its result is read out here instead.
      const shown = before.eliminators?.matches.find((match) => match.number === delta.number);
      const alreadyRead = shown?.events.at(-1)?.kind === "result";
      if (!(delta.silent || alreadyRead || resultsRead.has(delta.number))) {
        sentences.push(eliminatorResultSentence(delta.result));
      }
    } else if (delta.type === "eliminatorSkipVoted") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} voted to skip this match.`);
    } else if (delta.type === "skipVoted") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} voted to skip to the final table.`);
    } else if (delta.type === "xiLocked") {
      if (delta.auto) autoPicked += 1;
      else sentences.push(`${names.get(delta.id) ?? "Someone"} locked their Playing XI.`);
    } else if (delta.type === "xiUnlocked") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} unlocked their Playing XI.`);
    } else if (delta.type === "autoFilled") {
      autoFilled += 1;
    } else if (delta.type === "auctionFinished") {
      sentences.push(ALL_LOTS_DONE_TEXT);
    } else if (delta.type === "locked") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} locked ${delta.franchise}.`);
    } else if (delta.type === "unlocked") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} unlocked.`);
    } else if (delta.type === "left") sentences.push(`${names.get(delta.id) ?? "Someone"} left.`);
    else if (delta.type === "removed") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} was removed by the Admin.`);
    } else if (delta.type === "botTookOver") {
      sentences.push(
        `${names.get(delta.id) ?? "Someone"} left, and a Bot took over their Franchise.`,
      );
    } else if (delta.type === "adminChanged") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} is now the Admin.`);
    }
  }
  sentences.push(
    ...(cardSentences.length > MAX_CARDS_READ_OUT
      ? [`${cardSentences.length} matches were played.`]
      : cardSentences),
  );
  if (silentMatches.size > 0) {
    sentences.push(
      `${silentMatches.size} ${silentMatches.size === 1 ? "match was" : "matches were"} settled without being shown.`,
    );
  }
  if (autoPicked > 0) {
    sentences.push(
      `${autoPicked} Playing ${autoPicked === 1 ? "XI was" : "XIs were"} picked automatically at the Deadline.`,
    );
  }
  if (autoFilled > 0) {
    sentences.push(
      `${autoFilled} Squad ${autoFilled === 1 ? "place was" : "places were"} filled from unsold Cricketers.`,
    );
  }
  if (botsJoined > 0) {
    sentences.push(
      `${botsJoined} ${botsJoined === 1 ? "Bot" : "Bots"} took the remaining Franchises.`,
    );
  }
  return sentences.join(" ");
}
