import { type CSSProperties, useId, useRef, useState } from "react";
import { MAX_OVERSEAS, MIN_BOWLING_OPTIONS } from "../server/match/match.const";
import { XI_SIZE } from "../server/protocol/squad-rules.const";
import { isOverseas } from "../server/protocol/squad-rules.service";
import { SquadIcon } from "./squad-wheel.component";
import Tip from "./tip.component";
import { Glyph } from "./xi-parts.component";
import type { XiPicker } from "./xi-picks.service";
import { ARMBANDS } from "./xi-selection.service";

/** The part of one place each slice of the wheel fills. */
const SLICE_LENGTH = 0.78;
/** The eleven places round the wheel, counted from 0. */
const PLACES = Array.from({ length: XI_SIZE }, (_, place) => place);

/**
 * The Playing XI rules, drawn like the Squad rules: a wheel of the eleven places and one picture per rule.
 *
 * @param props - The choices.
 * @returns The dock button and its dialog.
 */
export default function XiRules({ xi }: { xi: XiPicker }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const tipId = useId();
  const [named, setNamed] = useState<string | null>(null);
  const chosen = xi.xi.map(xi.cricketerOf);
  const impact = xi.impactPlayer ? [xi.cricketerOf(xi.impactPlayer)] : [];
  // The limit covers the XI and the Impact Player together.
  const overseas = [...chosen, ...impact].filter(isOverseas).length;
  const bowlers = chosen.filter(({ role }) => role === "Bowler" || role === "All-rounder").length;
  const rules = [
    {
      name: "Players",
      have: chosen.length,
      range: `${XI_SIZE}`,
      met: chosen.length === XI_SIZE,
      art: <SquadIcon name="Squad" />,
    },
    {
      name: "Overseas, Impact Player included",
      have: overseas,
      range: `0–${MAX_OVERSEAS}`,
      met: overseas <= MAX_OVERSEAS,
      art: <Glyph name="flight" />,
    },
    {
      name: "Bowlers and All-rounders (a guide: bowling is checked on Lock)",
      have: bowlers,
      range: `${MIN_BOWLING_OPTIONS}+`,
      met: bowlers >= MIN_BOWLING_OPTIONS,
      art: <SquadIcon name="Bowlers" />,
    },
    {
      name: "Impact Player",
      have: xi.impactPlayer ? 1 : 0,
      range: "1",
      met: Boolean(xi.impactPlayer),
      art: <Glyph name="impact" />,
    },
    {
      name: `${ARMBANDS.captain.word}, ${ARMBANDS.captain.times} points`,
      have: xi.captain ? 1 : 0,
      range: "1",
      met: Boolean(xi.captain),
      art: <b>C</b>,
    },
    {
      name: `${ARMBANDS.viceCaptain.word}, ${ARMBANDS.viceCaptain.times} points`,
      have: xi.viceCaptain ? 1 : 0,
      range: "1",
      met: Boolean(xi.viceCaptain),
      art: <b>VC</b>,
    },
  ];
  return (
    <>
      <Tip id={tipId} tip={<p>Playing XI rules</p>}>
        <button
          type="button"
          className="dock-orb"
          aria-label={`Playing XI rules, ${chosen.length} of ${XI_SIZE} players`}
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          <Glyph name="rules" />
          <span className="fab-count" aria-hidden="true">
            {chosen.length}
          </span>
        </button>
      </Tip>
      <dialog ref={dialog} className="squad-dialog" aria-labelledby="xi-rules-title">
        <header>
          <h2 id="xi-rules-title">Playing XI rules</h2>
          <form method="dialog">
            <button type="submit" className="squad-close" aria-label="Close">
              <SquadIcon name="close" />
            </button>
          </form>
        </header>
        <span className="squad-wheel" aria-hidden="true">
          <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
            {PLACES.map((place) => (
              <circle
                key={place}
                cx="60"
                cy="60"
                r="50"
                pathLength={XI_SIZE}
                strokeDasharray={`${SLICE_LENGTH} ${XI_SIZE - SLICE_LENGTH}`}
                strokeDashoffset={-place}
                data-role={chosen[place]?.role}
                style={{ "--place": place } as CSSProperties}
              />
            ))}
          </svg>
          <b>
            {chosen.length}
            <small>/{XI_SIZE}</small>
          </b>
        </span>
        <ul className="squad-rules" aria-label="Playing XI requirements">
          {rules.map((rule) => (
            <li key={rule.name} data-met={rule.met || undefined}>
              <button
                type="button"
                aria-label={`${rule.name}: you have ${rule.have}, needs ${rule.range}.${rule.met ? " Met." : ""}`}
                aria-pressed={named === rule.name}
                onClick={() => setNamed(named === rule.name ? null : rule.name)}
              >
                <span className="squad-badge">{rule.art}</span>
              </button>
              <b aria-hidden="true">{rule.met ? `✓ ${rule.have}` : rule.have}</b>
              <small aria-hidden="true">{rule.range}</small>
            </li>
          ))}
        </ul>
        <p className="squad-caption" role="status">
          {named}
        </p>
        <h3 className="xi-key-title">Icons</h3>
        <ul className="xi-key">
          {(
            [
              ["Batters", "Batter"],
              ["Wicketkeepers", "Wicketkeeper"],
              ["All-rounders", "All-rounder"],
              ["Bowlers", "Bowler"],
              ["Uncapped Indians", "Uncapped Indian"],
            ] as const
          ).map(([icon, word]) => (
            <li key={icon}>
              <SquadIcon name={icon} />
              {word}
            </li>
          ))}
          <li>
            <Glyph name="flight" />
            Overseas
          </li>
          <li>
            <Glyph name="impact" />
            Impact Player
          </li>
        </ul>
      </dialog>
    </>
  );
}
