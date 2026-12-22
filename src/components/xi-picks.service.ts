import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { CricketerView, SquadEntry, YourXi } from "../server/protocol/protocol.schema";
import { XI_SIZE } from "../server/protocol/squad-rules.const";
import {
  ARMBANDS,
  type Armband,
  addRefusal,
  DEADLINE_PASSED,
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
  const panel = focused?.closest("section");
  const place = Array.from(panel?.querySelectorAll("button") ?? []).indexOf(
    focused as HTMLButtonElement,
  );
  /**
   * Makes the change at once, then puts focus back where the person was.
   */
  const apply = () => {
    flushSync(update);
    if (focused?.isConnected) return focused.focus({ preventScroll: true });
    // The pressed button left with its row, so take the one now in its place, or the panel itself.
    if (!panel || place < 0) return;
    const left = panel.querySelectorAll("button");
    (left[Math.min(place, left.length - 1)] ?? panel).focus({ preventScroll: true });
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
  // A change waiting for its transition is not in `draft` yet, so the next one builds on this.
  const pending = useRef<XiDraft | null>(null);
  /** Reads the picks including any change still waiting to be shown. @returns The picks. */
  const latest = () => pending.current ?? draft;
  const frozen = deadlinePassed ? DEADLINE_PASSED : locked ? "Unlock to change your XI" : null;

  /**
   * Looks up a Cricketer in the Squad.
   *
   * @param id - The Cricketer's id.
   * @returns The Cricketer.
   */
  const cricketerOf = (id: string) => byId.get(id) as CricketerView;
  /**
   * Names a Cricketer.
   *
   * @param id - The Cricketer's id.
   * @returns Their name.
   */
  const nameOf = (id: string) => cricketerOf(id).name;
  /**
   * Lists the Cricketers now in the XI.
   *
   * @returns Them, in batting order.
   */
  const chosen = () => latest().xi.map(cricketerOf);
  /** Reads the Impact Player. @returns The Cricketer, or null. */
  const impact = () => {
    const id = latest().impactPlayer;
    return id ? cricketerOf(id) : null;
  };
  /**
   * Says why a Cricketer cannot join the XI.
   *
   * @param id - The Cricketer's id.
   * @returns The reason, or null.
   */
  const refusal = (id: string) => addRefusal(chosen(), cricketerOf(id), impact(), frozen);
  /**
   * Says why a Cricketer cannot be the Impact Player.
   *
   * @param id - The Cricketer's id.
   * @returns The reason, or null.
   */
  const refusalAsImpact = (id: string) => impactRefusal(chosen(), cricketerOf(id), frozen);

  /**
   * Saves a change, animates it and says what happened.
   *
   * @param next - The new picks.
   * @param message - What to tell a screen reader.
   */
  const change = (next: XiDraft, message: string) => {
    const tidied = tidy(next);
    pending.current = tidied;
    withMotion(() => {
      if (pending.current === tidied) pending.current = null;
      setDraft(tidied);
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
    /**
     * Names a Cricketer's element so the browser can slide it from its old place to its new one.
     *
     * @param id - The Cricketer's id.
     * @returns The style for the element.
     */
    slides: (id: string) => ({
      viewTransitionName: `xi-${cricketers.findIndex((cricketer) => cricketer.id === id)}`,
    }),
    /**
     * Adds a Cricketer to the XI, or takes them out.
     *
     * @param id - The Cricketer's id.
     */
    toggle: (id: string) => {
      const now = latest();
      const removing = now.xi.includes(id);
      const reason = removing ? frozen : refusal(id);
      if (reason) return setSaid(reason);
      const xi = toggleCricketer(now.xi, id);
      change(
        { ...now, xi },
        `${nameOf(id)} ${removing ? "removed from" : "added to"} the XI. ${xi.length} of ${XI_SIZE}.`,
      );
    },
    /**
     * Moves a Cricketer to a batting place.
     *
     * @param id - The Cricketer's id.
     * @param place - Where to; 0 is the opener.
     * @param message - What to announce instead of the new place.
     */
    move: (id: string, place: number, message?: string) => {
      const now = latest();
      // Someone picked up may have been removed since, and must not come back.
      if (frozen || !now.xi.includes(id)) return;
      if (place < 0 || place >= now.xi.length || now.xi[place] === id) {
        if (message) setSaid(message);
        return;
      }
      change(
        { ...now, xi: moveTo(now.xi, id, place) },
        message ?? `${nameOf(id)} now bats at ${place + 1}.`,
      );
    },
    /**
     * Gives an armband, or takes it back.
     *
     * @param id - The Cricketer's id.
     * @param band - Which armband.
     */
    wear: (id: string, band: Armband) => {
      if (frozen) return setSaid(frozen);
      const now = latest();
      const off = now[band] === id;
      change(
        wearArmband(now, id, band),
        `${nameOf(id)} ${off ? "is no longer" : "is now"} ${ARMBANDS[band].word}.`,
      );
    },
    /**
     * Names the Impact Player, or clears the place.
     *
     * @param id - The Cricketer's id, or null to clear.
     */
    setImpact: (id: string | null) => {
      const reason = id ? refusalAsImpact(id) : frozen;
      if (reason) return setSaid(reason);
      change(
        { ...latest(), impactPlayer: id },
        id ? `${nameOf(id)} is the Impact Player.` : "Impact Player cleared.",
      );
    },
  };
}

/** The choices and actions, as the parts of the screen receive them. */
export type XiPicker = ReturnType<typeof useXiPicks>;
