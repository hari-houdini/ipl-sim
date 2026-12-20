// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import LobbyFabs, { type FabPerson } from "./lobby-fabs.component";

afterEach(cleanup);

/** Hari (the Admin, and the person looking) with Ann, who Locked MI, and Bo, who has not Locked. */
const PEOPLE: FabPerson[] = [
  { id: "p1", name: "Hari", franchise: null, locked: false, isAdmin: true, isYou: true },
  { id: "p2", name: "Ann", franchise: "MI", locked: true, isAdmin: false, isYou: false },
  { id: "p3", name: "Bo", franchise: null, locked: false, isAdmin: false, isYou: false },
];

/**
 * Renders the floating buttons with the Admin's view and some pretend actions inside the invite panel.
 *
 * @param overrides - Props to change for one test.
 * @returns The remove callback, so a test can check it.
 */
function show(overrides: Partial<Parameters<typeof LobbyFabs>[0]> = {}) {
  const onRemove = vi.fn();
  render(
    <LobbyFabs
      code="K74Q2M"
      details="Standard timing. 3 of 10 places taken."
      people={PEOPLE}
      removableIds={["p2", "p3"]}
      onRemove={onRemove}
      {...overrides}
    >
      <button type="button">Advance to Auction</button>
      <button type="button">Leave Lobby</button>
    </LobbyFabs>,
  );
  return { onRemove };
}

/** The invite button. */
const inviteButton = () => screen.getByRole("button", { name: "Invite friends" });
/** The people button, named with the count. */
const peopleButton = () => screen.getByRole("button", { name: /^People, \d+ in the Lobby$/ });

describe("the floating buttons", () => {
  it("start closed, each saying what it opens", () => {
    show();
    expect(inviteButton().getAttribute("aria-expanded")).toBe("false");
    expect(peopleButton().getAttribute("aria-expanded")).toBe("false");
    expect(peopleButton().getAttribute("aria-label")).toBe("People, 3 in the Lobby");
  });

  it("open the invite with the code, copy, timing, the next step and Leave Lobby together", () => {
    show();
    fireEvent.click(inviteButton());
    expect(inviteButton().getAttribute("aria-expanded")).toBe("true");
    const panel = within(screen.getByRole("region", { name: "Invite friends" }));
    expect(panel.getByText("Lobby code: K, 7, 4, Q, 2, M")).toBeTruthy();
    expect(panel.getByRole("button", { name: "Copy link" })).toBeTruthy();
    expect(panel.getByText("Standard timing. 3 of 10 places taken.")).toBeTruthy();
    expect(panel.getByRole("button", { name: "Advance to Auction" })).toBeTruthy();
    expect(panel.getByRole("button", { name: "Leave Lobby" })).toBeTruthy();
  });

  it("moves focus into the invite when it opens and back to its button on Escape", () => {
    show();
    fireEvent.click(inviteButton());
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Invite friends" }));
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Escape" });
    expect(inviteButton().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(inviteButton());
  });

  it("lists the people with the Admin first and no You or Admin badge", () => {
    show();
    fireEvent.click(peopleButton());
    const items = within(screen.getByRole("list", { name: "Participants" })).getAllByRole(
      "listitem",
    );
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining("Hari (Admin) (you)"),
      expect.stringContaining("Ann"),
      expect.stringContaining("Bo"),
    ]);
    expect(screen.queryByText("Admin")).toBeNull();
    expect(screen.queryByText("You")).toBeNull();
  });

  it("floats a crown over the Admin only, hidden from screen readers", () => {
    show();
    fireEvent.click(peopleButton());
    const crowns = document.querySelectorAll(".crown");
    expect(crowns).toHaveLength(1);
    expect(crowns[0].getAttribute("aria-hidden")).toBe("true");
    expect(crowns[0].closest("li")?.textContent).toContain("Hari");
  });

  it("tints an avatar with the Locked Franchise and leaves the others plain", () => {
    show();
    const avatars = [...document.querySelectorAll(".fab-avatar")];
    expect(avatars.map((avatar) => avatar.getAttribute("data-franchise"))).toEqual([
      null,
      "MI",
      null,
    ]);
  });

  it("says each Locked Franchise in words, so colour is never the only cue", () => {
    show();
    fireEvent.click(peopleButton());
    expect(screen.getByText("MI").closest("li")?.textContent).toContain("Ann");
    expect(screen.getByText("Franchise")).toBeTruthy();
    expect(screen.getAllByText("Franchise")).toHaveLength(1);
  });

  it("offers Remove only for the people the viewer may remove, and passes the person on", () => {
    const { onRemove } = show();
    fireEvent.click(peopleButton());
    expect(screen.queryByRole("button", { name: "Remove Hari" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove Ann" }));
    expect(onRemove).toHaveBeenCalledWith({ id: "p2", name: "Ann" });
  });

  it("offers no Remove at all to someone who may not remove", () => {
    show({ removableIds: [] });
    expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
  });

  it("opens one at a time and closes on a press outside", () => {
    show();
    fireEvent.click(inviteButton());
    fireEvent.click(peopleButton());
    expect(inviteButton().getAttribute("aria-expanded")).toBe("false");
    expect(peopleButton().getAttribute("aria-expanded")).toBe("true");
    fireEvent.pointerDown(document.body);
    expect(peopleButton().getAttribute("aria-expanded")).toBe("false");
  });

  it("keeps closed panels out of reach of the keyboard and screen readers", () => {
    show();
    const panel = () => screen.getByRole("region", { name: "People in the Lobby", hidden: true });
    expect(panel().hasAttribute("inert")).toBe(true);
    fireEvent.click(peopleButton());
    expect(panel().hasAttribute("inert")).toBe(false);
  });

  it("shows each person's extra line, such as the Auction purse", () => {
    show({ people: [{ ...PEOPLE[0], extra: "₹100 cr, 2 of 15" }, PEOPLE[1]] });
    fireEvent.click(peopleButton());
    expect(screen.getByText("₹100 cr, 2 of 15")).toBeTruthy();
  });
});
