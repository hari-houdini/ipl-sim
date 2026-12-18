import type { ReactNode } from "react";
import { PHASE_LABELS, type PhaseName } from "../server/protocol/phase-flow.const";

/** The inputs the interstitial accepts. */
interface PhaseInterstitialProps {
  /** The stage the Lobby is in. */
  phase: PhaseName;
  /** The headline, such as "2 of 4 owners have a Franchise". */
  headline: string;
  /** Short facts, taken from the view model only. */
  facts: readonly string[];
  /** The Admin's advance button or the waiting message. */
  children: ReactNode;
}

/** The glyph in the middle of each stage's illustration, as SVG path data (a plain table, so every stage has one). */
const PHASE_GLYPHS: Record<PhaseName, string> = {
  lobby: "M44 62h32M60 46v32",
  "franchise-selection": "M46 58l10 10 20-22",
  auction: "M48 74l24-24M54 46l18 18",
  "playing-xi": "M42 78V46h14v32M64 78V46h14v32",
  league: "M42 70l14-14 10 8 14-18",
  eliminators: "M44 48h14v14H44zM62 62h14v14H62z",
  awards: "M60 44l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z",
};

/**
 * The screen between stages, used by every stage: a status pill, a decorative animated illustration (hidden from
 * assistive technology), a headline, some facts and then whatever the person does next (the Admin's button, or a
 * message that the Admin moves things on).
 *
 * @param props - The stage, headline, facts and the next step.
 * @returns The interstitial.
 */
export default function PhaseInterstitial({
  phase,
  headline,
  facts,
  children,
}: PhaseInterstitialProps) {
  return (
    <section className="interstitial" aria-labelledby="interstitial-heading">
      <svg
        className="phase-art"
        data-phase={phase}
        viewBox="0 0 120 120"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle className="art-ring" cx="60" cy="60" r="50" strokeDasharray="2 7" />
        <circle className="art-ring art-ring-slow" cx="60" cy="60" r="34" strokeDasharray="14 10" />
        <path d={PHASE_GLYPHS[phase]} />
      </svg>
      <div className="interstitial-body">
        <span className="status-pill">
          <i aria-hidden="true" />
          {PHASE_LABELS[phase]}
        </span>
        <h3 id="interstitial-heading">{headline}</h3>
        {facts.length > 0 ? (
          <ul className="interstitial-facts">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        ) : null}
        {children}
      </div>
    </section>
  );
}
