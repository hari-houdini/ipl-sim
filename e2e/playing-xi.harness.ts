import { expect, type Page } from "@playwright/test";
import { squadEntry } from "../src/components/squad.harness";
import type { Snapshot } from "../src/server/protocol/protocol.schema";
import { openLobbyAsAdmin } from "./lobby.harness";

/** The Roles of the made-up Squad, repeated down the list. */
const ROLES = ["Batter", "Wicketkeeper", "All-rounder", "Bowler"] as const;
/** Fifteen Cricketers: P1 to P10 Indian (P1 Uncapped), P11 to P15 English. */
const SQUAD = Array.from({ length: 15 }, (_, index) =>
  squadEntry(`P${index + 1}`, {
    country: index < 10 ? "India" : "England",
    role: ROLES[index % ROLES.length],
    capped: index !== 0,
  }),
);
/** How long the made-up Deadline has to run, in milliseconds. */
const TIME_LEFT_MS = 180_000;

/** A finished, legal set of picks from that Squad. */
export const SAVED_XI = {
  xi: SQUAD.slice(0, 11).map((entry) => entry.cricketer.id),
  impactPlayer: SQUAD[11].cricketer.id,
  captain: SQUAD[0].cricketer.id,
  viceCaptain: SQUAD[1].cricketer.id,
};

/**
 * Shows a page the Playing XI without playing a whole Auction, by changing what the mock game tells it.
 *
 * @param page - A fresh page.
 * @param yourXi - What the server holds for this person, or null.
 */
export async function openPlayingXi(page: Page, yourXi: Snapshot["yourXi"] = null) {
  await openLobbyAsAdmin(page);
  await page.route("**/mock/*/connect*", async (route) => {
    // Without the sequence number the game answers with the whole Lobby rather than just the news.
    const response = await route.fetch({ url: route.request().url().split("?")[0] });
    const reply = await response.json();
    const snapshot: Snapshot = reply.snapshot;
    snapshot.phase = "playing-xi";
    snapshot.deadlineAt = snapshot.serverNow + TIME_LEFT_MS;
    snapshot.yourXi = yourXi;
    for (const person of snapshot.participants) {
      if (person.id !== snapshot.you) continue;
      person.franchise = "CSK";
      person.locked = true;
      person.squad = SQUAD;
    }
    await route.fulfill({ response, json: reply });
  });
  await expect(page.getByRole("heading", { name: "Playing XI" })).toBeVisible();
}
