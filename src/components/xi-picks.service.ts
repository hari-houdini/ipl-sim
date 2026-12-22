import { useState } from "react";
import { flushSync } from "react-dom";
import type { CricketerView, SquadEntry, YourXi } from "../server/protocol/protocol.schema";
import { XI_SIZE } from "../server/protocol/squad-rules.const";
import {
  ARMBANDS,
  type Armband,
  addRefusal,
  EMPTY_DRAFT,
  impactRefusal,
  moveTo,
  tidy,
  toggleCricketer,
  wearArmband,
  type XiDraft,
  xiProblem,
} from "./xi-selection.service";

/**
 * Applies a change with a sliding animation, unless motion is reduced, paused or not supported. Focus stays put.
 *
 * @param update - The state change.
 */
function withMotion(update: () => void) {
  const focused = document.activeElement as HTMLElement | null;
  const apply = () => {
    flushSync(update);
    if (focused?.isConnected) focused.focus({ preventScroll: true });
  };
  const still =
    !document.startViewTransition ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.motion === "paused";
  if (still) apply();
  else document.startViewTransition(apply);
}

/**
 * Turns what the server holds into what is shown.
 *
 * @param yourXi - The viewer's saved XI, or null.
 * @returns The picks.
 */
function draftOf(yourXi: YourXi | null): XiDraft {
  if (!yourXi) return EMPTY_DRAFT;
  const { xi, impactPlayer, captain, viceCaptain } = yourXi;
  return { xi, impactPlayer, captain, viceCaptain };
}

/**
 * The Playing XI choices on screen: what is picked, why anything is blocked, and how to change it. Every change is
 * announced. It starts again from the server's copy whenever that changes.
 *
 * @param squad - The viewer's Squad.
 * @param yourXi - The XI the server has for them, or null.
 * @param deadlinePassed - True once nothing can change.
 * @returns The picks and the actions.
 */
export function useXiPicks(
  squad: readonly SquadEntry[],
  yourXi: YourXi | null,
  deadlinePassed: boolean,
) {
  const [draft, setDraft] = useState(() => draftOf(yourXi));
  const [said, setSaid] = useState("");
  const saved = JSON.stringify(yourXi);
  const [seen, setSeen] = useState(saved);
  if (saved !== seen) {
    setSeen(saved);
    if (yourXi) setDraft(draftOf(yourXi));
  }
  const cricketers = squad.map((entry) => entry.cricketer);
  const byId = new Map(cricketers.map((cricketer) => [cricketer.id, cricketer]));
  const locked = yourXi?.locked === true;
  const frozen = deadlinePassed
    ? "The Deadline has passed"
    : locked
      ? "Unlock to change your XI"
      : null;

  /** Looks up a Cricketer in the Squad. */
  const cricketerOf = (id: string) => byId.get(id) as CricketerView;
  const nameOf = (id: string) => cricketerOf(id).name;
  const chosen = () => draft.xi.map(cricketerOf);
  const impact = draft.impactPlayer ? cricketerOf(draft.impactPlayer) : null;
  const refusal = (id: string) => addRefusal(chosen(), cricketerOf(id), impact, frozen);
  const refusalAsImpact = (id: string) => impactRefusal(chosen(), cricketerOf(id), frozen);

  /**
   * Saves a change, animates it and says what happened.
   *
   * @param next - The new picks.
   * @param message - What to tell a screen reader.
   */
  const change = (next: XiDraft, message: string) => {
    withMotion(() => {
      setDraft(tidy(next));
      setSaid(message);
    });
  };

  return {
    ...draft,
    draft,
    said,
    locked,
    frozen,
    cricketers,
    cricketerOf,
    nameOf,
    refusal,
    refusalAsImpact,
    problem: xiProblem(cricketers, draft),
    say: setSaid,
    /** Names a Cricketer's element so the browser can slide it from its old place to its new one. */
    slides: (id: string) => ({
      viewTransitionName: `xi-${cricketers.findIndex((cricketer) => cricketer.id === id)}`,
    }),
    /** Adds a Cricketer to the XI, or takes them out. */
    toggle: (id: string) => {
      const removing = draft.xi.includes(id);
      const reason = removing ? frozen : refusal(id);
      if (reason) return setSaid(reason);
      const xi = toggleCricketer(draft.xi, id);
      change(
        { ...draft, xi },
        `${nameOf(id)} ${removing ? "removed from" : "added to"} the XI. ${xi.length} of ${XI_SIZE}.`,
      );
    },
    /** Moves a Cricketer to a batting place (0 is the opener). */
    move: (id: string, place: number) => {
      if (frozen || place < 0 || place >= draft.xi.length || draft.xi[place] === id) return;
      change(
        { ...draft, xi: moveTo(draft.xi, id, place) },
        `${nameOf(id)} now bats at ${place + 1}.`,
      );
    },
    /** Gives an armband, or takes it back. */
    wear: (id: string, band: Armband) => {
      if (frozen) return setSaid(frozen);
      const off = draft[band] === id;
      change(
        wearArmband(draft, id, band),
        `${nameOf(id)} ${off ? "is no longer" : "is now"} ${ARMBANDS[band].word}.`,
      );
    },
    /** Names the Impact Player, or clears the place. */
    setImpact: (id: string | null) => {
      const reason = id ? refusalAsImpact(id) : frozen;
      if (reason) return setSaid(reason);
      change(
        { ...draft, impactPlayer: id },
        id ? `${nameOf(id)} is the Impact Player.` : "Impact Player cleared.",
      );
    },
  };
}

/** The choices and actions, as the parts of the screen receive them. */
export type XiPicker = ReturnType<typeof useXiPicks>;
