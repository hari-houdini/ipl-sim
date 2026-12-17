// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AwardsView, AwardWinnerView, Snapshot } from "../server/protocol/protocol.schema";
import Awards from "./awards.component";

afterEach(cleanup);

/**
 * Builds one Cricketer Award winner for tests.
 *
 * @param name - Their name.
 * @param franchise - Their Franchise code.
 * @param overrides - Any figures to change.
 * @returns The winner.
 */
function winner(
  name: string,
  franchise: string,
  overrides: Partial<AwardWinnerView> = {},
): AwardWinnerView {
  return {
    name,
    franchise,
    value: 100,
    runs: 612,
    wickets: 3,
    strikeRate: 145.25,
    economy: 7.4,
    points: 640.5,
    pricePaidLakh: 800,
    ...overrides,
  };
}

const AWARDS: AwardsView = {
  champion: "MI",
  orangeCap: winner("Star Bat", "CSK", { value: 612, runs: 612 }),
  purpleCap: winner("Fast Arm", "MI", { value: 23, wickets: 23, economy: 7.45, runs: 40 }),
  mostValuable: winner("All Round", "RR", { value: 701.5, points: 701.5 }),
  emerging: winner("Young Gun", "RCB", { value: 410, points: 410, pricePaidLakh: 20 }),
  bestBuy: winner("Bargain Bin", "KKR", { value: 380.5, points: 390.5, pricePaidLakh: 20 }),
  squadValue: { franchise: "SRH", value: 1234.5 },
};

const PEOPLE: Snapshot["participants"] = [
  {
    id: "p1",
    name: "Hari",
    franchise: "CSK",
    locked: true,
    isAdmin: true,
    isBot: false,
    purseLakh: 0,
    squad: [],
    xiLocked: true,
  },
  {
    id: "p2",
    name: "Ann",
    franchise: "MI",
    locked: true,
    isAdmin: false,
    isBot: false,
    purseLakh: 0,
    squad: [],
    xiLocked: true,
  },
];

/**
 * Shows the Awards for Hari.
 *
 * @param awards - The Awards.
 * @param onSave - Called with the image when the viewer saves it.
 */
function show(awards: AwardsView = AWARDS, onSave: (svg: string) => void = () => {}) {
  render(<Awards awards={awards} participants={PEOPLE} youId="p1" code="ABC234" onSave={onSave} />);
}

/**
 * Finds one Award's entry by its title.
 *
 * @param title - The Award's name.
 * @returns The text of that entry.
 */
function entry(title: string): string {
  const item = screen.getByRole("heading", { name: title }).closest("li");
  return item?.textContent ?? "";
}

describe("the Awards screen", () => {
  it("names the champion with who runs the Franchise", () => {
    show();
    expect(entry("Champion")).toContain("MI (Ann)");
  });

  it("shows each Cricketer Award with its supporting figures", () => {
    show();
    expect(entry("Orange Cap")).toContain("Star Bat (CSK, You)");
    expect(entry("Orange Cap")).toContain("612 runs");
    expect(entry("Orange Cap")).toContain("strike rate 145.3");
    expect(entry("Purple Cap")).toContain("Fast Arm (MI, Ann)");
    expect(entry("Purple Cap")).toContain("23 wickets");
    expect(entry("Purple Cap")).toContain("economy 7.45");
    expect(entry("Most Valuable Cricketer")).toContain("701.5 points");
    expect(entry("Emerging Cricketer")).toContain("Young Gun (RCB)");
    expect(entry("Best Buy")).toContain("bought for");
    expect(entry("Best Buy")).toContain("390.5 points");
  });

  it("gives the Lobby award to the best-managed Squad", () => {
    show();
    expect(entry("Best-managed Squad")).toContain("SRH");
    expect(entry("Best-managed Squad")).toContain("1234.5");
  });

  it("says when an Award was not given", () => {
    show({ ...AWARDS, emerging: null, squadValue: null });
    expect(entry("Emerging Cricketer")).toContain("Not awarded");
    expect(entry("Best-managed Squad")).toContain("Not awarded");
  });

  it("publishes the points formula", () => {
    show();
    fireEvent.click(screen.getByText("How points are scored"));
    const formula = screen.getByText(/25 points for each wicket/);
    expect(formula.textContent).toContain("1 point for each run");
  });
});

describe("saving the results as an image", () => {
  it("hands a shareable image of the Awards to the saver, without any server", () => {
    const onSave = vi.fn();
    show(AWARDS, onSave);
    fireEvent.click(screen.getByRole("button", { name: "Save results as image" }));
    expect(onSave).toHaveBeenCalledOnce();
    const svg = onSave.mock.calls[0][0] as string;
    expect(svg.startsWith("<svg")).toBe(true);
    for (const text of ["Star Bat", "Fast Arm", "Young Gun", "ABC234"]) expect(svg).toContain(text);
  });

  it("escapes names so they cannot break the image", () => {
    const onSave = vi.fn();
    show({ ...AWARDS, orangeCap: winner("A & <B>", "CSK") }, onSave);
    fireEvent.click(screen.getByRole("button", { name: "Save results as image" }));
    const svg = onSave.mock.calls[0][0] as string;
    expect(svg).toContain("A &amp; &lt;B&gt;");
    expect(svg).not.toContain("<B>");
  });

  it("keeps the list of Awards in a labelled list", () => {
    show();
    expect(
      within(screen.getByRole("list", { name: "Awards" })).getAllByRole("listitem"),
    ).toHaveLength(7);
  });
});
