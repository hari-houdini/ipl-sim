// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import LobbyIsland from "./lobby.component";

describe("Lobby island", () => {
  it("says the Lobby is live once it has hydrated", async () => {
    render(<LobbyIsland />);
    expect(await screen.findByText("Lobby is live")).toBeTruthy();
  });
});
