import type { LeagueMatchView } from "../server/protocol/protocol.schema";
import { dismissalText, extrasText, formatOvers, sideCode } from "./league-text.service";

/** Decimal places for strike rate and economy. */
const FIGURE_DECIMALS = 2;

/** The inputs a scrollable table accepts. */
interface ScrollTableProps {
  /** What the table is, such as "CSK batting"; it names both the table and its scroll area. */
  label: string;
  /** The table's rows. */
  children: React.ReactNode;
}

/**
 * A table that scrolls sideways on a narrow phone. The scroll area can be reached with the keyboard, so nobody is
 * locked out of the columns that do not fit.
 *
 * @param props - The label and the rows.
 * @returns The table inside its scroll area.
 */
function ScrollTable({ label, children }: ScrollTableProps) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable area must be focusable so keyboard users can scroll it
    <section className="scroll-x" aria-label={`${label} scroll area`} tabIndex={0}>
      <table className="scorecard-table">
        <caption>{label}</caption>
        {children}
      </table>
    </section>
  );
}

/** The inputs the scorecard accepts. */
interface ScorecardProps {
  /** The finished match to show. */
  match: LeagueMatchView;
}

/**
 * The full scorecard of a finished match: for each innings the batting and bowling figures, extras, fall of wickets and
 * the over-by-over progression, all as real tables so a screen reader can read them row by row.
 *
 * @param props - The match.
 * @returns The scorecard.
 */
export default function Scorecard({ match }: ScorecardProps) {
  return (
    <div className="scorecard">
      {match.scorecard.innings.map((innings) => {
        const batting = sideCode(match, innings.batting);
        const bowling = sideCode(match, innings.batting === "home" ? "away" : "home");
        return (
          <section key={innings.innings} aria-label={`Innings ${innings.innings}`}>
            <h4>
              Innings {innings.innings}: {batting} {innings.runs}/{innings.wickets} (
              {formatOvers(innings.legalBalls)} overs)
            </h4>
            <ScrollTable label={`${batting} batting`}>
              <thead>
                <tr>
                  <th scope="col">Batter</th>
                  <th scope="col">How out</th>
                  <th scope="col">R</th>
                  <th scope="col">B</th>
                  <th scope="col">4s</th>
                  <th scope="col">6s</th>
                  <th scope="col">SR</th>
                </tr>
              </thead>
              <tbody>
                {innings.batters.map((line) => (
                  <tr key={line.name}>
                    <th scope="row">{line.name}</th>
                    <td>{dismissalText(line.out)}</td>
                    <td>{line.runs}</td>
                    <td>{line.balls}</td>
                    <td>{line.fours}</td>
                    <td>{line.sixes}</td>
                    <td>{line.strikeRate.toFixed(FIGURE_DECIMALS)}</td>
                  </tr>
                ))}
              </tbody>
            </ScrollTable>
            <p>{extrasText(innings.extras)}</p>
            {innings.fallOfWickets.length > 0 ? (
              <p>
                Fall of wickets:{" "}
                {innings.fallOfWickets
                  .map((fall) => `${fall.wicket}-${fall.runs} (${fall.name})`)
                  .join(", ")}
              </p>
            ) : null}
            {innings.bowlers.length > 0 ? (
              <ScrollTable label={`${bowling} bowling`}>
                <thead>
                  <tr>
                    <th scope="col">Bowler</th>
                    <th scope="col">O</th>
                    <th scope="col">R</th>
                    <th scope="col">W</th>
                    <th scope="col">Econ</th>
                  </tr>
                </thead>
                <tbody>
                  {innings.bowlers.map((line) => (
                    <tr key={line.name}>
                      <th scope="row">{line.name}</th>
                      <td>{formatOvers(line.legalBalls)}</td>
                      <td>{line.runs}</td>
                      <td>{line.wickets}</td>
                      <td>{line.economy.toFixed(FIGURE_DECIMALS)}</td>
                    </tr>
                  ))}
                </tbody>
              </ScrollTable>
            ) : null}
            {innings.overs.length > 0 ? (
              <ScrollTable label={`${batting} over by over`}>
                <thead>
                  <tr>
                    <th scope="col">Over</th>
                    <th scope="col">Runs</th>
                    <th scope="col">Wkts</th>
                    <th scope="col">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {innings.overs.map((over) => (
                    <tr key={over.over}>
                      <th scope="row">{over.over}</th>
                      <td>{over.runs}</td>
                      <td>{over.wickets}</td>
                      <td>
                        {over.teamRuns}/{over.teamWickets}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </ScrollTable>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
