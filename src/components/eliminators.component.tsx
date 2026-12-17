import type {
  EliminatorMatchView,
  EliminatorsView,
  Snapshot,
} from "../server/protocol/protocol.schema";
import { joinNames } from "./advance-rule.service";
import {
  eliminatorEventSentence,
  eliminatorResultSentence,
  eliminatorStageName,
} from "./eliminator-text.service";

/** The inputs the Eliminators screen accepts. */
interface EliminatorsProps {
  /** The Eliminators so far. */
  eliminators: EliminatorsView;
  /** Everyone in the Lobby, to tell humans from Bots and find who is still to vote. */
  participants: Snapshot["participants"];
  /** The viewer's public id. */
  youId: string;
  /** Called when the viewer votes to skip the match under way. */
  onVoteSkip: () => void;
}

/**
 * Shows the Eliminators: every match so far, newest first, with the condensed events of the one under way and a button
 * to vote to skip it for the humans whose Franchises are playing.
 *
 * @param props - The Eliminators so far, the Participants, the viewer and what to do on a skip vote.
 * @returns The Eliminators screen.
 */
export default function Eliminators({
  eliminators,
  participants,
  youId,
  onVoteSkip,
}: EliminatorsProps) {
  const newestFirst = [...eliminators.matches].reverse();
  return (
    <div className="eliminators">
      <ul className="eliminator-matches">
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
  const humansInMatch = participants.filter(
    (person) =>
      !person.isBot && (person.franchise === match.home || person.franchise === match.away),
  );
  const iAmIn = humansInMatch.some((person) => person.id === youId);
  const iVoted = match.skipVotes.includes(youId);
  const stillToVote = humansInMatch.filter((person) => !match.skipVotes.includes(person.id));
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
