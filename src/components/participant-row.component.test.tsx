// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ParticipantRow from "./participant-row.component";

afterEach(cleanup);

/** A Participant who has Locked Mumbai Indians. */
const LOCKED = { id: "p1", name: "Asha", franchise: "MI", locked: true, isAdmin: true };
/** A Participant with no Franchise yet. */
const OPEN = { id: "p2", name: "Dev", franchise: null, locked: false, isAdmin: false };

/**
 * Shows one row inside a list, as the screen does.
 *
 * @param props - The row's inputs.
 */
function row(props: Partial<React.ComponentProps<typeof ParticipantRow>> = {}) {
  render(
    <ul>
      <ParticipantRow person={LOCKED} isYou={false} onRemove={() => undefined} {...props} />
    </ul>,
  );
}

describe("ParticipantRow", () => {
  it("shows the Franchise pill, the name, what is Locked and the Admin badge", () => {
    row();
    expect(screen.getByText("Asha")).toBeTruthy();
    expect(screen.getByText("Locked MI")).toBeTruthy();
    expect(screen.getByText("Admin")).toBeTruthy();
    expect(document.querySelector(".franchise-pill")?.getAttribute("aria-hidden")).toBe("true");
    expect(document.querySelector(".watermark")?.closest("[aria-hidden]")).not.toBeNull();
    expect(document.querySelector("li")?.getAttribute("data-franchise")).toBe("MI");
  });

  it("shows a dashed dash and 'No franchise yet' until a Franchise is Locked", () => {
    row({ person: OPEN });
    expect(screen.getByText("No franchise yet")).toBeTruthy();
    expect(document.querySelector(".franchise-pill")?.textContent).toBe("–");
    expect(document.querySelector(".watermark")).toBeNull();
    expect(document.querySelector("li")?.hasAttribute("data-franchise")).toBe(false);
  });

  it("marks the viewer's own row with a You badge", () => {
    row({ person: OPEN, isYou: true });
    expect(screen.getByText("You")).toBeTruthy();
  });

  it("never says whether someone is online, away or a Bot", () => {
    row({ person: { ...OPEN, isBot: true } as never });
    expect(screen.queryByText(/online|away|offline|bot/i)).toBeNull();
  });

  it("offers a named Remove button only when the viewer may remove this person", () => {
    const onRemove = vi.fn();
    row({ onRemove, canRemove: true });
    fireEvent.click(screen.getByRole("button", { name: "Remove Asha" }));
    expect(onRemove).toHaveBeenCalledWith(LOCKED);
    cleanup();
    row({ canRemove: false });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("adds any extra line, such as the Auction purse", () => {
    row({ extra: "₹90 Cr, 3 of 15" });
    expect(screen.getByText("₹90 Cr, 3 of 15")).toBeTruthy();
  });
});
