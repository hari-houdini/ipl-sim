// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdvanceControl from "./advance-control.component";
import DeadlineCountdown from "./deadline-countdown.component";
import WaitingForAdmin from "./waiting-for-admin.component";

afterEach(cleanup);

describe("advance control", () => {
  it("names the stage it leads to and advances when pressed", () => {
    const advance = vi.fn();
    render(<AdvanceControl nextLabel="Auction" blockedReason={null} onAdvance={advance} />);
    expect(screen.getByText(/Next: Auction/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Advance to Auction" }));
    expect(advance).toHaveBeenCalledTimes(1);
  });

  it("can carry its own label, as the Lobby's Start game does", () => {
    render(
      <AdvanceControl
        label="Start game"
        nextLabel="Franchise selection"
        blockedReason={null}
        onAdvance={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Start game" })).toBeTruthy();
    expect(screen.getByText(/Next: Franchise selection/)).toBeTruthy();
  });

  it("when it must wait, does nothing, says why and stays reachable by keyboard", () => {
    const advance = vi.fn();
    render(
      <AdvanceControl
        nextLabel="Auction"
        blockedReason="Waiting for Ann to Lock a Franchise."
        onAdvance={advance}
      />,
    );
    const button = screen.getByRole("button", { name: "Advance to Auction" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.hasAttribute("disabled")).toBe(false);
    expect(button.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("Waiting for Ann to Lock a Franchise.")).toBeTruthy();
    fireEvent.click(button);
    expect(advance).not.toHaveBeenCalled();
  });
});

describe("waiting for the Admin", () => {
  it("says what comes next and what it involves", () => {
    render(<WaitingForAdmin nextLabel="Auction" blurb="Everyone bids." />);
    expect(screen.getByText(/Waiting for the Admin to move on to the Auction/)).toBeTruthy();
    expect(screen.getByText(/Everyone bids/)).toBeTruthy();
  });
});

describe("deadline countdown", () => {
  it("shows the time left as minutes and seconds", () => {
    render(<DeadlineCountdown label="Time to Lock a Franchise" remainingMs={90_000} />);
    expect(screen.getByText("Time to Lock a Franchise")).toBeTruthy();
    expect(screen.getByText("1:30")).toBeTruthy();
  });

  it("hides the ticking digits from screen readers and announces only milestones", () => {
    const { rerender } = render(<DeadlineCountdown label="Time" remainingMs={62_000} />);
    expect(screen.getByText("1:02").getAttribute("aria-hidden")).toBe("true");
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("");
    rerender(<DeadlineCountdown label="Time" remainingMs={61_000} />);
    expect(status.textContent).toBe("");
    rerender(<DeadlineCountdown label="Time" remainingMs={60_000} />);
    expect(status.textContent).toBe("1 minute left.");
    rerender(<DeadlineCountdown label="Time" remainingMs={30_000} />);
    expect(status.textContent).toBe("30 seconds left.");
    act(() => {
      rerender(<DeadlineCountdown label="Time" remainingMs={0} />);
    });
    expect(status.textContent).toMatch(/Time is up/);
    expect(screen.getByText("0:00")).toBeTruthy();
  });
});
