import { useState } from "react";
import { leagueIsOver, leagueTable } from "../server/protocol/league-table.service";
import type {
  LeagueMatchView,
  LeagueView,
  Snapshot,
  StandingRow,
} from "../server/protocol/protocol.schema";
import { joinNames } from "./advance-rule.service";
import { leagueOutcome } from "./league-end.service";
import { formatNrr, resultSentence, scoreLine, tossSentence } from "./league-text.service";
import Scorecard from "./scorecard.component";

/** The inputs the League screen accepts. */
interface LeagueProps {
  /** The League Phase so far. */
  league: LeagueView;
  /** Everyone in the Lobby, so each Franchise can show who owns it. */
  participants: Snapshot["participants"];
  /** The viewer's id, so their own Franchise is marked. */
  youId: string;
  /** Every Franchise code, so Franchises that have not played yet still appear in the table. */
  franchiseCodes: readonly string[];
  /** Called when the viewer votes to skip to the final table. */
  onVoteSkip: () => void;
  /** True once the League is over for good (after the Awards): only the table and the result cards are shown. */
  readOnly?: boolean;
}

/**
 * Shows the League Phase: the live League table and a result card for every match revealed so far, newest first. The
 * viewer's own Franchise is marked with words ("You", "Your match"), not just colour, so it works for everyone.
 *
 * @param props - The League so far, the Participants, the viewer, the Franchise codes and what to do on a skip vote.
 * @returns The League screen.
 */
export default function League({
  league,
  participants,
  youId,
  franchiseCodes,
  onVoteSkip,
  readOnly = false,
}: LeagueProps) {
  const ownerOf = new Map(participants.map((person) => [person.franchise, person]));
  const myFranchise = participants.find((person) => person.id === youId)?.franchise ?? null;
  const table = leagueTable(franchiseCodes, league.revealed);
  const newestFirst = [...league.revealed].reverse();
  const over = leagueIsOver(league);
  const iVoted = league.skipVotes.includes(youId);
  /**
   * Names a Franchise with its owner.
   *
   * @param code - The Franchise code.
   * @returns For example "CSK (Hari)", or just the code for a Bot's Franchise.
   */
  const label = (code: string) => {
    const owner = ownerOf.get(code);
    return owner && !owner.isBot ? `${code} (${owner.name})` : code;
  };
  return (
    <div className="league">
      <p>
        {league.revealed.length} of {league.matchesTotal} matches played.
      </p>
      {readOnly ? null : over ? (
        <LeagueEnded table={table} participants={participants} />
      ) : (
        <div className="skip-vote">
          <button type="button" disabled={iVoted} onClick={onVoteSkip}>
            {iVoted ? "You voted to skip" : "Vote to skip to the final table"}
          </button>
          <p className="muted">Skipping needs a majority of the humans present.</p>
          {league.skipVotes.length > 0 ? (
            <p role="status">
              {league.skipVotes.length} {league.skipVotes.length === 1 ? "vote" : "votes"} to skip
              so far.
            </p>
          ) : null}
        </div>
      )}
      <table className="league-table">
        <caption>League table</caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Franchise</th>
            <th scope="col">P</th>
            <th scope="col">W</th>
            <th scope="col">L</th>
            <th scope="col">Pts</th>
            <th scope="col">NRR</th>
            <th scope="col">Form</th>
          </tr>
        </thead>
        <tbody>
          {table.map((row, index) => (
            <tr key={row.code} className={row.code === myFranchise ? "own-row" : undefined}>
              <td>{index + 1}</td>
              <th scope="row">
                {label(row.code)}
                {row.code === myFranchise ? <span className="tag"> You</span> : null}
              </th>
              <td>{row.played}</td>
              <td>{row.won}</td>
              <td>{row.lost}</td>
              <td>{row.points}</td>
              <td>{formatNrr(row.nrr)}</td>
              <td>{row.form.join(" ") || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {newestFirst.length > 0 ? (
        <ol className="result-cards" aria-label="Result cards" reversed>
          {newestFirst.map((match) => (
            <ResultCardItem
              key={match.number}
              match={match}
              myFranchise={myFranchise}
              label={label}
            />
          ))}
        </ol>
      ) : null}
    </div>
  );
}

/** The inputs one result card accepts. */
interface ResultCardItemProps {
  /** The match to show. */
  match: LeagueMatchView;
  /** The viewer's Franchise code, or null. */
  myFranchise: string | null;
  /** Names a Franchise code with its owner. */
  label: (code: string) => string;
}

/**
 * One result card: the match number and teams, the ground and pitch hint, the toss, the scores, the result and the Man of
 * the Match, and a button that opens the full scorecard.
 *
 * @param props - The match, the viewer's Franchise and the naming function.
 * @returns The card as a list item.
 */
function ResultCardItem({ match, myFranchise, label }: ResultCardItemProps) {
  const mine = match.home === myFranchise || match.away === myFranchise;
  const [open, setOpen] = useState(false);
  return (
    <li className={mine ? "result-card own-match" : "result-card"}>
      <h3>
        Match {match.number}: {label(match.home)} v {label(match.away)}
        {mine ? <span className="tag"> Your match</span> : null}
      </h3>
      <p className="muted">
        {match.venue}. {match.pitchHint}
      </p>
      <p>{tossSentence(match)}</p>
      <ul>
        {scoreLine(match).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p>
        <strong>{resultSentence(match)}</strong> Man of the Match: {match.manOfTheMatch}
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${open ? "Hide" : "Show"} scorecard for match ${match.number}`}
        onClick={() => setOpen(!open)}
      >
        {open ? "Hide" : "Show"} scorecard
      </button>
      {open ? <Scorecard match={match} /> : null}
    </li>
  );
}

/** The inputs the League-ended panel accepts. */
interface LeagueEndedProps {
  /** The final League table, best first. */
  table: StandingRow[];
  /** Everyone in the Lobby. */
  participants: Snapshot["participants"];
}

/**
 * What everyone sees when every League match is done: who goes through to the Eliminators and what happens next. If no
 * human Franchise qualified it says so, because the Eliminators are then resolved without the humans.
 *
 * @param props - The final table and the Participants.
 * @returns The League-ended panel.
 */
function LeagueEnded({ table, participants }: LeagueEndedProps) {
  const outcome = leagueOutcome(table, participants);
  return (
    <section className="league-ended" aria-labelledby="league-ended-title">
      {outcome.nobodyQualified ? (
        <>
          <h3 id="league-ended-title">Nobody qualified for the Eliminators</h3>
          <p>
            {joinNames(outcome.qualified)} reach the Eliminators. None of the Franchises run by
            humans finished in the top four, so the Eliminators are resolved without you.
          </p>
          <p>The Admin moves everyone on when they are ready.</p>
        </>
      ) : (
        <>
          <h3 id="league-ended-title">The League Phase is over</h3>
          <p>{joinNames(outcome.qualified)} reach the Eliminators.</p>
          <p>Through to the Eliminators: {joinNames(outcome.humansQualified)}.</p>
          <p>The Admin starts the Eliminators when everyone is ready.</p>
        </>
      )}
    </section>
  );
}
