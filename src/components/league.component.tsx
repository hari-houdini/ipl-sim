import { useState } from "react";
import { leagueTable } from "../server/protocol/league-table.service";
import type { LeagueMatchView, LeagueView, Snapshot } from "../server/protocol/protocol.schema";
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
}

/**
 * Shows the League Phase: the live League table and a result card for every match revealed so far, newest first. The
 * viewer's own Franchise is marked with words ("You", "Your match"), not just colour, so it works for everyone.
 *
 * @param props - The League so far, the Participants, the viewer and the Franchise codes.
 * @returns The League screen.
 */
export default function League({ league, participants, youId, franchiseCodes }: LeagueProps) {
  const ownerOf = new Map(participants.map((person) => [person.franchise, person]));
  const myFranchise = participants.find((person) => person.id === youId)?.franchise ?? null;
  const table = leagueTable(franchiseCodes, league.revealed);
  const newestFirst = [...league.revealed].reverse();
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
