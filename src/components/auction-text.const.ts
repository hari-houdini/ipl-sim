import type { Milestone } from "./deadline.service";

/** What everyone is told when the last Lot has closed. */
export const ALL_LOTS_DONE_TEXT = "All Lots are done.";

/** The moments a screen reader is told the time left on a Lot (seconds left, largest first). */
export const LOT_MILESTONES: readonly Milestone[] = [
  { seconds: 10, text: "10 seconds left on this Lot." },
  { seconds: 5, text: "5 seconds left." },
  { seconds: 0, text: "Bidding has closed." },
];

/** What comes after the Auction, which arrives in a later release: its name and a line about it. */
export const AFTER_AUCTION = {
  label: "Playing XI",
  blurb: "Everyone picks eleven Cricketers from their Squad.",
} as const;
