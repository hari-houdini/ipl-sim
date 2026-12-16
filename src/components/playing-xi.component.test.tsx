// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SquadEntry, YourXi } from "../server/protocol/protocol.schema";
import PlayingXi from "./playing-xi.component";

afterEach(cleanup);

/** A Squad of fifteen: c1 to c11 Indian Bowlers and Batters, c12 to c15 Overseas Batters. */
const SQUAD: SquadEntry[] = Array.from({ length: 15 }, (_, index) => ({
  cricketer: {
    id: `c${index + 1}`,
    name: `Cricketer ${index + 1}`,
    role: index < 6 ? "Bowler" : "Batter",
    country: index < 11 ? "India" : "England",
    capped: index % 2 === 0,
    basePriceLakh: 20,
    overall: 60,
  },
  priceLakh: 20,
  autoFilled: false,
}));

/**
 * Shows the Playing XI screen.
 *
 * @param overrides - What to change: the saved XI, or whether the Deadline has passed.
 * @returns The Lock and Unlock spies.
 */
function show(overrides: { yourXi?: YourXi | null; late?: boolean } = {}) {
  const onLock = vi.fn();
  const onUnlock = vi.fn();
  render(
    <PlayingXi
      squad={SQUAD}
      yourXi={overrides.yourXi ?? null}
      deadlinePassed={overrides.late ?? false}
      onLock={onLock}
      onUnlock={onUnlock}
    />,
  );
  return { onLock, onUnlock };
}

/**
 * Ticks the "in XI" box for a Cricketer.
 *
 * @param name - Their name.
 */
function pick(name: string) {
  fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(`^${name}\\b`) }));
}

/**
 * Chooses the first eleven Cricketers for the XI.
 */
function pickEleven() {
  for (let number = 1; number <= 11; number += 1) pick(`Cricketer ${number}`);
}

describe("choosing the Playing XI", () => {
  it("counts the XI and the Overseas Cricketers, and says why it cannot be Locked yet", () => {
    show();
    pick("Cricketer 1");
    expect(screen.getByText(/1 of 11 chosen/)).toBeTruthy();
    const lock = screen.getByRole("button", { name: "Lock Playing XI" });
    expect(lock.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText(/Choose 10 more Cricketers for the XI/)).toBeTruthy();
  });

  it("does not let a twelfth Cricketer in", () => {
    show();
    pickEleven();
    expect(
      screen.getByRole<HTMLInputElement>("checkbox", { name: /^Cricketer 12\b/ }).disabled,
    ).toBe(true);
  });

  it("offers the bench as Impact Player choices, and nobody from the XI", () => {
    show();
    pickEleven();
    const bench = screen.getByRole("group", { name: /Impact Player/ });
    expect(within(bench).getAllByRole("radio")).toHaveLength(4);
    expect(within(bench).queryByRole("radio", { name: /^Cricketer 3\b/ })).toBeNull();
  });

  it("Locks the XI in batting order with the Impact Player once everything is chosen", () => {
    const { onLock } = show();
    pickEleven();
    fireEvent.click(screen.getByRole("radio", { name: /^Cricketer 12\b/ }));
    const lock = screen.getByRole("button", { name: "Lock Playing XI" });
    expect(lock.getAttribute("aria-disabled")).toBeNull();
    fireEvent.click(lock);
    expect(onLock).toHaveBeenCalledWith(
      ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "c10", "c11"],
      "c12",
    );
  });

  it("will not Lock until an Impact Player is chosen", () => {
    const { onLock } = show();
    pickEleven();
    expect(screen.getByText("Choose an Impact Player from the four on the bench.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lock Playing XI" }));
    expect(onLock).not.toHaveBeenCalled();
  });

  it("explains the bowling options rule as a hint, not as the real check", () => {
    show();
    pickEleven();
    expect(screen.getByText(/6 of your XI are Bowlers or All-rounders/)).toBeTruthy();
  });
});

describe("the batting order", () => {
  it("follows the order Cricketers were chosen in, and can be changed with the buttons", () => {
    show();
    pickEleven();
    const order = screen.getByRole("list", { name: "Batting order" });
    expect(within(order).getAllByRole("listitem")[0].textContent).toMatch(/Cricketer 1\b/);
    fireEvent.click(within(order).getByRole("button", { name: "Move Cricketer 2 up" }));
    const names = within(order)
      .getAllByRole("listitem")
      .map((item) => item.textContent ?? "");
    expect(names[0]).toMatch(/Cricketer 2\b/);
    expect(names[1]).toMatch(/Cricketer 1\b/);
  });

  it("cannot move the first up or the last down", () => {
    show();
    pickEleven();
    const order = screen.getByRole("list", { name: "Batting order" });
    expect(
      within(order)
        .getByRole("button", { name: "Move Cricketer 1 up" })
        .getAttribute("aria-disabled"),
    ).toBe("true");
    expect(
      within(order)
        .getByRole("button", { name: "Move Cricketer 11 down" })
        .getAttribute("aria-disabled"),
    ).toBe("true");
  });

  it("sends the changed order when Locking", () => {
    const { onLock } = show();
    pickEleven();
    fireEvent.click(screen.getByRole("radio", { name: /^Cricketer 12\b/ }));
    fireEvent.click(screen.getByRole("button", { name: "Move Cricketer 2 up" }));
    fireEvent.click(screen.getByRole("button", { name: "Lock Playing XI" }));
    expect(onLock.mock.calls[0][0].slice(0, 2)).toEqual(["c2", "c1"]);
  });
});

describe("a Locked XI", () => {
  const locked: YourXi = {
    xi: ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "c10", "c11"],
    impactPlayer: "c12",
    locked: true,
  };

  it("is shown read only with an Unlock button", () => {
    const { onUnlock } = show({ yourXi: locked });
    expect(
      screen.getByRole<HTMLInputElement>("checkbox", { name: /^Cricketer 1\b/ }).disabled,
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "Move Cricketer 2 up" }).getAttribute("aria-disabled"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Unlock Playing XI" }));
    expect(onUnlock).toHaveBeenCalled();
  });

  it("cannot be Unlocked once the Deadline has passed", () => {
    const { onUnlock } = show({ yourXi: locked, late: true });
    const unlock = screen.getByRole("button", { name: "Unlock Playing XI" });
    expect(unlock.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(unlock);
    expect(onUnlock).not.toHaveBeenCalled();
    expect(screen.getByText(/The Deadline has passed/)).toBeTruthy();
  });

  it("starts an Unlocked XI from what was saved, so it can be fine-tuned", () => {
    show({ yourXi: { ...locked, locked: false } });
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: /^Cricketer 1\b/ }).checked).toBe(
      true,
    );
    expect(screen.getByRole<HTMLInputElement>("radio", { name: /^Cricketer 12\b/ }).checked).toBe(
      true,
    );
    expect(
      screen.getByRole("button", { name: "Lock Playing XI" }).getAttribute("aria-disabled"),
    ).toBeNull();
  });
});
