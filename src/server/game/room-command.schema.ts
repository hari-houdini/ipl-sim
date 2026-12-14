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

/** The commands a browser can send a room with POST. */
export const COMMAND_ACTIONS = ["say", "open", "bid"] as const;

/** Everything a browser can ask a room for: the commands plus the stream and diagnostic reads (GET). */
export const ROOM_ACTIONS = ["events", "ws", "state", ...COMMAND_ACTIONS] as const;

/** The name of one room action, such as `bid`. */
export type RoomAction = (typeof ROOM_ACTIONS)[number];

/** A command after checking: which kind it is, plus the checked fields it needs. */
export type RoomCommand =
  | { action: "say"; text: string }
  | { action: "open" }
  | { action: "bid"; bidder: string; amount: number };

/**
 * Checks a POST body against the action it was sent to.
 *
 * @param action - The action name from the address, such as `bid`.
 * @param body - The untrusted JSON body.
 * @returns The typed command, or null when the action is not a command or the body is not valid.
 */
export function parseRoomCommand(action: string, body: unknown): RoomCommand | null {
  if (action === "open") return { action };
  if (action === "say") {
    const parsed = SayCommand.safeParse(body);
    return parsed.success ? { action, ...parsed.data } : null;
  }
  if (action === "bid") {
    const parsed = BidCommand.safeParse(body);
    return parsed.success ? { action, ...parsed.data } : null;
  }
  return null;
}
