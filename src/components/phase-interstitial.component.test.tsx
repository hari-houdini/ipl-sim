// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PhaseInterstitial from "./phase-interstitial.component";

afterEach(cleanup);

describe("PhaseInterstitial", () => {
  it("shows a status pill, a headline, facts and what to do next", () => {
    render(
      <PhaseInterstitial
        phase="franchise-selection"
        headline="2 of 4 owners have a Franchise"
        facts={["Next: Auction"]}
      >
        <button type="button">Advance to Auction</button>
      </PhaseInterstitial>,
    );
    expect(screen.getByText("Franchise selection")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "2 of 4 owners have a Franchise" })).toBeTruthy();
    expect(screen.getByText("Next: Auction")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Advance to Auction" })).toBeTruthy();
  });

  it("hides the animated illustration from assistive technology", () => {
    const { container } = render(
      <PhaseInterstitial phase="auction" headline="Bidding" facts={[]}>
        <p>Waiting</p>
      </PhaseInterstitial>,
    );
    const art = container.querySelector(".phase-art");
    expect(art?.getAttribute("aria-hidden")).toBe("true");
    expect(art?.getAttribute("data-phase")).toBe("auction");
  });
});
