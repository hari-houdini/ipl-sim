// Server-only. Validates what the browser sends to a room; never import it from a React island.
import { z } from "zod";

/** A Lobby code: exactly six capital letters or digits. */
export const LobbyCode = z.string().regex(/^[A-Z0-9]{6}$/);

/** A short chat-style message from a Participant, 1 to 200 characters after trimming spaces. */
export const SayCommand = z.object({ text: z.string().trim().min(1).max(200) });

/** A bid in the Auction spike: who bids and how much (a whole positive number). */
export const BidCommand = z.object({
  bidder: z.string().min(1).max(32),
  amount: z.number().int().positive(),
});
