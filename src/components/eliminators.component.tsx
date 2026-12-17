import { humansInMatch } from "../server/protocol/eliminators.service";
import type {
  EliminatorMatchView,
  EliminatorsView,
  Snapshot,
} from "../server/protocol/protocol.schema";
import { joinNames } from "./advance-rule.service";
import { type Bracket, type BracketSlot, bracketOf } from "./bracket.service";
import {
  eliminatorEventSentence,
  eliminatorResultSentence,
  eliminatorStageName,
} from "./eliminator-text.service";

/** The inputs the Eliminators screen accepts. */
interface EliminatorsProps {
  /** The Eliminators so far. */
  eliminators: EliminatorsView;
  /** The four Franchises that qualified, best first (the top of the final League table). */
  seeds: readonly string[];
  /** Everyone in the Lobby, to tell humans from Bots and find who is still to vote. */
  participants: Snapshot["participants"];
  /** The viewer's public id. */
  youId: string;
  /** Called when the viewer votes to skip the match under way. */
  onVoteSkip: () => void;
  /** True after the Awards start: the bracket and results stay to browse, without the "move on" panel. */
  readOnly?: boolean;
}

/**
 * Shows the Eliminators: the bracket, every match so far (newest first) with the condensed events of the one under way
 * and a button to vote to skip it for the humans whose Franchises are playing, and the Eliminators-ended panel once the
 * Final is won.
 *
 * @param props - The Eliminators so far, the qualifiers, the Participants, the viewer and what to do on a skip vote.
 * @returns The Eliminators screen.
 */
export default function Eliminators({
  eliminators,
  seeds,
  participants,
  youId,
  onVoteSkip,
  readOnly = false,
}: EliminatorsProps) {
  const newestFirst = [...eliminators.matches].reverse();
  const bracket = bracketOf(seeds, eliminators.matches);
  const myFranchise = participants.find((person) => person.id === youId)?.franchise ?? null;
  /**
   * Names a Franchise with who runs it and whether it is out, in words (not just colour).
   *
   * @param code - The Franchise code.
   * @returns For example "MI (Ann)", "CSK (You)", "KKR (out)" or "CSK (You, out)".
   */
  const label = (code: string) => {
    const owner = participants.find((person) => person.franchise === code && !person.isBot);
    const notes = [
      code === myFranchise ? "You" : owner?.name,
      bracket.alive.includes(code) ? undefined : "out",
    ].filter(Boolean);
    return notes.length > 0 ? `${code} (${notes.join(", ")})` : code;
  };
  return (
    <div className="eliminators">
      <BracketList bracket={bracket} label={label} />
      {bracket.champion && !readOnly ? (
        <section className="eliminators-ended" aria-labelledby="eliminators-ended-title">
          <h3 id="eliminators-ended-title">The Eliminators are over</h3>
          <p>{label(bracket.champion)} are the champions.</p>
          <p>The Admin moves everyone on to the Awards.</p>
        </section>
      ) : null}
      <ul className="eliminator-matches" aria-label="Matches">
        {newestFirst.map((match) => (
          <EliminatorMatchItem
            key={match.number}
            match={match}
            participants={participants}
            youId={youId}
            onVoteSkip={onVoteSkip}
          />
        ))}
      </ul>
    </div>
  );
}

/** The words for a place in the bracket that depends on a match that is not over (the first two matches never wait). */
const WAITING_FOR: Partial<Record<BracketSlot["stage"], [string, string]>> = {
  "qualifier-2": ["loser of Qualifier 1", "winner of the Eliminator"],
  final: ["winner of Qualifier 1", "winner of Qualifier 2"],
};

/** What to say for a place in the bracket that is not decided and has no named feeder match. */
const TO_BE_DECIDED = "to be decided";

/** The inputs the bracket list accepts. */
interface BracketListProps {
  /** The bracket. */
  bracket: Bracket;
  /** Names a Franchise with who runs it and whether it is out. */
  label: (code: string) => string;
}

/**
 * The four matches of the bracket in order, each with who plays (or what decides it), where it stands and its result.
 *
 * @param props - The bracket and how to name a Franchise.
 * @returns The bracket list.
 */
function BracketList({ bracket, label }: BracketListProps) {
  return (
    <ol className="bracket" aria-label="Bracket">
      {bracket.slots.map((slot) => {
        const [homeWaits, awayWaits] = WAITING_FOR[slot.stage] ?? [TO_BE_DECIDED, TO_BE_DECIDED];
        const home = slot.home ? label(slot.home) : homeWaits;
        const away = slot.away ? label(slot.away) : awayWaits;
        return (
          <li key={slot.stage}>
            {eliminatorStageName(slot.stage)}: {home} against {away}.{" "}
            {slot.result
              ? eliminatorResultSentence(slot.result)
              : slot.status === "live"
                ? "Live now."
                : "Still to play."}
          </li>
        );
      })}
    </ol>
  );
}

/** The inputs one match accepts. */
interface EliminatorMatchItemProps {
  /** The match. */
  match: EliminatorMatchView;
  /** Everyone in the Lobby. */
  participants: Snapshot["participants"];
  /** The viewer's public id. */
  youId: string;
  /** Called when the viewer votes to skip. */
  onVoteSkip: () => void;
}

/**
 * One match: its heading, its events or result, and the skip controls while it is live.
 *
 * @param props - The match, the Participants, the viewer and what to do on a skip vote.
 * @returns One list item.
 */
function EliminatorMatchItem({ match, participants, youId, onVoteSkip }: EliminatorMatchItemProps) {
  const humans = humansInMatch(match, participants);
  const iAmIn = humans.some((person) => person.id === youId);
  const iVoted = match.skipVotes.includes(youId);
  const stillToVote = humans.filter((person) => !match.skipVotes.includes(person.id));
  const live = match.result === null;
  return (
    <li>
      <h3>
        {eliminatorStageName(match.stage)}: {match.home} against {match.away}
      </h3>
      {match.result ? (
        <p>
          {eliminatorResultSentence(match.result)}
          {match.events.length === 0 ? " Settled without being shown." : null}
        </p>
      ) : (
        <p>Live now.</p>
      )}
      {match.events.length > 0 ? (
        <ol className="eliminator-events" aria-label="Events" reversed>
          {[...match.events].reverse().map((event, index) => (
            // Events never change once shown, and their order is fixed, so the position is a stable key.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <li key={index}>{eliminatorEventSentence(event)}</li>
          ))}
        </ol>
      ) : null}
      {live ? (
        iAmIn ? (
          <div className="skip-vote">
            <button type="button" disabled={iVoted} onClick={onVoteSkip}>
              {iVoted ? "You voted to skip" : "Vote to skip this match"}
            </button>
            <p className="muted">Skipping needs every human in this match to agree.</p>
            {match.skipVotes.length > 0 && stillToVote.length > 0 ? (
              <p role="status">
                Waiting for {joinNames(stillToVote.map((person) => person.name))} to vote to skip.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="muted">You are watching this one.</p>
        )
      ) : null}
    </li>
  );
}
