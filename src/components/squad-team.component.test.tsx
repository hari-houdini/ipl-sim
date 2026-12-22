// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { squadEntry } from "./squad.harness";
import SquadTeam from "./squad-team.component";

afterEach(cleanup);

/** A Squad with one of each thing the drawer marks, listed out of Role order. */
const SQUAD = [
  squadEntry("Bo Wler", { role: "Bowler", country: "Australia" }),
  squadEntry("Bat Ter", { capped: false }),
  squadEntry("Kee Per", { role: "Wicketkeeper", autoFilled: true }),
];

/** The player rows, in the order shown. */
function rows() {
  return within(screen.getByRole("list", { name: "Players" })).getAllByRole("listitem");
}

describe("a team's players", () => {
  it("lists them by Role with each mark said in words", () => {
    render(<SquadTeam squad={SQUAD} />);
    expect(rows().map((row) => row.querySelector("summary")?.textContent)).toEqual([
      expect.stringMatching(/Bat Ter.*Batter, Uncapped Indian/),
      expect.stringMatching(/Kee Per.*Wicketkeeper, Filled automatically/),
      expect.stringMatching(/Bo Wler.*Bowler, Overseas/),
    ]);
  });

  it("counts each kind and lights up the players of the one pressed", () => {
    render(<SquadTeam squad={SQUAD} />);
    const overseas = screen.getByRole("button", { name: "Overseas: 1" });
    fireEvent.click(overseas);
    expect(overseas.getAttribute("aria-pressed")).toBe("true");
    expect(rows().map((row) => row.hasAttribute("data-lit"))).toEqual([false, false, true]);
    fireEvent.click(overseas);
    expect(rows().some((row) => row.hasAttribute("data-lit"))).toBe(false);
  });

  it("counts each Role group and lights up its players", () => {
    render(<SquadTeam squad={SQUAD} />);
    expect(screen.getByRole("button", { name: "All-rounders: 0" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bowlers: 1" }));
    expect(rows().map((row) => row.hasAttribute("data-lit"))).toEqual([false, false, true]);
  });

  it("says so when there are no players", () => {
    render(<SquadTeam squad={[]} />);
    expect(screen.getByText("No players yet")).toBeTruthy();
  });
});
