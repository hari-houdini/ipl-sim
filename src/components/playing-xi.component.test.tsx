// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { SquadEntry, YourXi } from "../server/protocol/protocol.schema";
import PlayingXi from "./playing-xi.component";
import { squadEntry } from "./squad.harness";

beforeAll(() => {
  // jsdom has no modal dialogs or media queries, so give it what the screen asks for.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

afterEach(cleanup);

/** The Roles of the fifteen: enough of each to show every filter. */
const ROLES = ["Batter", "Wicketkeeper", "All-rounder", "Bowler"] as const;

/** Fifteen Cricketers: P1 to P10 Indian, P11 to P15 from England, so a fifth Overseas can be tried. */
const SQUAD: SquadEntry[] = Array.from({ length: 15 }, (_, index) => ({
  ...squadEntry(`P${index + 1}`, {
    country: index < 10 ? "India" : "England",
    role: ROLES[index % ROLES.length],
    capped: index !== 0,
  }),
}));

/**
 * Reads a test Cricketer's id by number.
 *
 * @param number - 1 to 15.
 * @returns The id.
 */
const idOf = (number: number) => SQUAD[number - 1].cricketer.id;

/** A finished XI: P1 to P11 (one Overseas), P12 as Impact Player. */
const SAVED: YourXi = {
  xi: Array.from({ length: 11 }, (_, index) => idOf(index + 1)),
  impactPlayer: idOf(12),
  captain: idOf(1),
  viceCaptain: idOf(2),
  locked: false,
};

/**
 * Renders the screen.
 *
 * @param props - The saved XI and whether it is too late.
 * @returns The callbacks and a way to redraw.
 */
function show({ yourXi = null as YourXi | null, late = false } = {}) {
  const onLock = vi.fn();
  const onUnlock = vi.fn();
  /**
   * Builds the screen with one saved XI.
   *
   * @param saved - What the server holds.
   * @returns The element.
   */
  const view = (saved: YourXi | null) => (
    <PlayingXi
      squad={SQUAD}
      yourXi={saved}
      deadlinePassed={late}
      onLock={onLock}
      onUnlock={onUnlock}
    />
  );
  const { rerender } = render(view(yourXi));
  return { onLock, onUnlock, redraw: (saved: YourXi) => rerender(view(saved)) };
}

/**
 * Presses a button by its name.
 *
 * @param name - The accessible name.
 */
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

/**
 * Reads the names in the batting order.
 *
 * @returns One name per place.
 */
const batting = () =>
  within(screen.getByRole("region", { name: "Batting order" }))
    .queryAllByRole("button", { name: /^Remove / })
    .map((button) => button.getAttribute("aria-label")?.replace("Remove ", ""));

describe("picking the Playing XI", () => {
  it("starts empty, says so, and offers everyone on the bench", () => {
    show();
    expect(screen.getByText(/No one in your XI yet/)).toBeTruthy();
    expect(screen.getByText(/No Impact Player/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Add to XI: / })).toHaveLength(15);
  });

  it("adds with + in batting order, removes with −, and announces each", () => {
    show();
    press("Add to XI: P2");
    press("Add to XI: P1");
    expect(batting()).toEqual(["P2", "P1"]);
    expect(screen.getByRole("status").textContent).toBe("P1 added to the XI. 2 of 11.");
    press("Remove P2");
    expect(batting()).toEqual(["P1"]);
  });

  it("tells each Cricketer's Role, marks and country in words", () => {
    show();
    const bench = screen.getByRole("list", { name: "Bench" });
    const [first] = within(bench).getAllByRole("listitem");
    expect(first.textContent).toContain("Batter, Uncapped Indian, India");
    expect(within(bench).getAllByRole("listitem")[10].textContent).toContain(
      "All-rounder, Overseas, England",
    );
  });

  it("filters the bench by Role and explains each empty list", () => {
    // P14, the last Wicketkeeper, plays instead of P11, so every Wicketkeeper is in the XI.
    show({ yourXi: { ...SAVED, xi: [...SAVED.xi.slice(0, 10), idOf(14)] } });
    fireEvent.click(screen.getByRole("radio", { name: /^Wicketkeepers/ }));
    expect(screen.getByText("All 4 Wicketkeepers are in your XI.")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /^Everyone/ }));
    expect(screen.getAllByRole("button", { name: /^Add to XI: / })).toHaveLength(4);
  });

  it("blocks a fifth Overseas Cricketer, counting the Impact Player, and says why", () => {
    show();
    for (const number of [11, 12, 13]) press(`Add to XI: P${number}`);
    press("Impact Player: P14");
    const blocked = screen.getByRole("button", { name: "Add to XI: P15" });
    expect(blocked.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(blocked);
    expect(batting()).toHaveLength(3);
    expect(screen.getByRole("status").textContent).toBe(
      "Only 4 Overseas allowed, Impact Player included",
    );
    press("Clear Impact Player P14");
    press("Add to XI: P15");
    expect(batting()).toHaveLength(4);
  });

  it("gives the armbands, and swaps them", () => {
    show({ yourXi: SAVED });
    press("C, Captain 2×: P2");
    expect(
      screen.getByRole("button", { name: "C, Captain 2×: P2" }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: "VC, Vice captain 1.5×: P1" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("moves someone by pressing their number and then another, with no dragging", () => {
    show({ yourXi: SAVED });
    press("Reorder P3, number 3");
    press("Move P3 to number 1");
    expect(batting()?.slice(0, 3)).toEqual(["P3", "P1", "P2"]);
  });

  it("moves a picked-up Cricketer with the arrow keys, and Escape puts them back", () => {
    show({ yourXi: SAVED });
    press("Reorder P1, number 1");
    /**
     * Finds P1's drag handle.
     *
     * @returns The button.
     */
    const handle = () => screen.getByRole("button", { name: /^Reorder P1,/ });
    fireEvent.keyDown(handle(), { key: "ArrowDown" });
    expect(batting()?.slice(0, 2)).toEqual(["P2", "P1"]);
    fireEvent.keyDown(handle(), { key: "Escape" });
    expect(batting()?.slice(0, 2)).toEqual(["P1", "P2"]);
  });

  it("never brings back someone who was removed while picked up", () => {
    show({ yourXi: SAVED });
    press("Reorder P3, number 3");
    press("Remove P3");
    press("Reorder P1, number 1");
    expect(batting()).toHaveLength(10);
    expect(batting()).not.toContain("P3");
  });

  it("says where Escape put someone", () => {
    show({ yourXi: SAVED });
    press("Reorder P1, number 1");
    fireEvent.keyDown(screen.getByRole("button", { name: /^Reorder P1,/ }), { key: "Escape" });
    expect(screen.getByRole("status").textContent).toBe("P1 put back at 1.");
  });

  it("keeps keyboard focus on the same control of the next row when a row goes", () => {
    show({ yourXi: SAVED });
    const remove = screen.getByRole("button", { name: "Remove P3" });
    remove.focus();
    fireEvent.click(remove);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Remove P4");
  });

  it("keeps focus in the panel when the last control in it goes", () => {
    show();
    press("Add to XI: P1");
    const remove = screen.getByRole("button", { name: "Remove P1" });
    remove.focus();
    fireEvent.click(remove);
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Batting order" }));
  });

  it("announces the Escape, and keeps both of two quick adds, while a transition is pending", () => {
    const pending: (() => void)[] = [];
    Object.assign(document, {
      startViewTransition: (apply: () => void) => pending.push(apply),
    });
    /** Runs the changes the browser was holding back. */
    const paint = () =>
      act(() => {
        for (const apply of pending.splice(0)) apply();
      });
    show({ yourXi: { ...SAVED, xi: SAVED.xi.slice(0, 9) } });
    press("Add to XI: P10");
    press("Add to XI: P11");
    paint();
    expect(batting()).toHaveLength(11);
    press("Reorder P1, number 1");
    const handle = () => screen.getByRole("button", { name: /^Reorder P1,/ });
    fireEvent.keyDown(handle(), { key: "ArrowDown" });
    paint();
    fireEvent.keyDown(handle(), { key: "Escape" });
    paint();
    expect(screen.getByRole("status").textContent).toBe("P1 put back at 1.");
    Reflect.deleteProperty(document, "startViewTransition");
  });

  it("Locks the picks once everything is chosen, and not before", () => {
    const { onLock } = show();
    press("Lock Playing XI");
    expect(onLock).not.toHaveBeenCalled();
    cleanup();
    const full = show({ yourXi: SAVED });
    press("Lock Playing XI");
    const { locked, ...picks } = SAVED;
    expect(full.onLock).toHaveBeenCalledWith(picks);
    expect(locked).toBe(false);
  });

  it("shows the rules and counts them from the dock", () => {
    show({ yourXi: SAVED });
    press("Playing XI rules, 11 of 11 Cricketers");
    const rules = within(screen.getByRole("dialog", { name: "Playing XI rules" }));
    expect(
      rules.getByRole("button", {
        name: "Overseas, Impact Player included: you have 2, needs 0–4. Met.",
      }),
    ).toBeTruthy();
  });
});

describe("a Locked XI", () => {
  const locked = { ...SAVED, locked: true };

  it("blocks every change and offers Unlock", () => {
    const { onUnlock, redraw } = show();
    redraw(locked);
    expect(batting()).toHaveLength(11);
    press("Remove P1");
    expect(batting()).toHaveLength(11);
    press("C, Captain 2×: P3");
    press("Reorder P2, number 2");
    expect(screen.getByRole("status").textContent).toBe("Unlock to change your XI");
    press("Unlock Playing XI");
    expect(onUnlock).toHaveBeenCalled();
  });

  it("cannot be Unlocked once the Deadline has passed", () => {
    const { onUnlock } = show({ yourXi: locked, late: true });
    const unlock = screen.getByRole("button", { name: "Unlock Playing XI" });
    expect(unlock.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(unlock);
    expect(onUnlock).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toBe("The Deadline has passed");
  });
});
