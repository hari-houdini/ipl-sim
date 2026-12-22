import { MAX_PARTICIPANTS, NAME_MAX } from "../server/protocol/lobby-limits.const";
import type { ErrorCode } from "../server/protocol/protocol.schema";

/** What a refusal says (the problem) and what the person can do about it (the action). */
export interface FriendlyMessage {
  /** What went wrong, in plain words. */
  problem: string;
  /** What to try next. */
  action: string;
}

/** The message for every refusal reason. Typed as a full record so a new reason cannot be forgotten. */
const MESSAGES: Record<ErrorCode, FriendlyMessage> = {
  lobby_not_found: {
    problem: "No Lobby has that code.",
    action: "Check the code with the Admin, or create a Lobby of your own.",
  },
  lobby_full: {
    problem: "That Lobby is full.",
    action: `A Lobby holds ${MAX_PARTICIPANTS} people. Ask the Admin to free a place, or create your own Lobby.`,
  },
  lobby_started: {
    problem: "That game has already started.",
    action: "You cannot join once the game is under way. Ask the Admin to start a new Lobby.",
  },
  name_taken: {
    problem: "Someone in this Lobby already has that name.",
    action: "Pick a different display name.",
  },
  name_not_allowed: {
    problem: "That display name is not allowed.",
    action: "Choose a different display name.",
  },
  invalid_command: {
    problem: "That did not look right.",
    action: `Use a display name of 1 to ${NAME_MAX} characters and try again.`,
  },
  already_joined: {
    problem: "You are already in this Lobby.",
    action: "Open the Lobby page to carry on.",
  },
  not_joined: {
    problem: "You are not in this Lobby.",
    action: "Join with the code and a display name.",
  },
  not_admin: {
    problem: "Only the Admin can do that.",
    action: "Ask the Admin of this Lobby.",
  },
  not_in_match: {
    problem: "Your Franchise is not playing in this match.",
    action: "Only the humans whose Franchises are in a match can skip it. Enjoy the show.",
  },
  wrong_phase: {
    problem: "That is not possible at this stage of the game.",
    action: "Wait for the Admin to move the Lobby on.",
  },
  no_such_participant: {
    problem: "That person is no longer in the Lobby.",
    action: "The list has been refreshed; try again if needed.",
  },
  replaced: {
    problem: "A Bot has taken over your Franchise.",
    action:
      "You were away too long, or you left, so you cannot rejoin this Lobby. Go back to Home to start or join another.",
  },
  lobby_ended: {
    problem: "This Lobby has ended.",
    action: "The game is over or nobody is left in it. Go back to Home to start or join another.",
  },
  bid_closed: {
    problem: "Bidding is not open on this Lot right now.",
    action: "Wait for the countdown, or for the next Lot.",
  },
  bid_outdated: {
    problem: "The price moved before your bid arrived.",
    action: "Check the new price and bid again.",
  },
  already_leading: {
    problem: "You already have the top bid.",
    action: "Wait for someone to bid against you.",
  },
  not_enough_purse: {
    problem: "You do not have enough Purse left for that bid.",
    action: "Pass on this Cricketer, or wait for a cheaper Lot.",
  },
  squad_full: {
    problem: "Your Squad is full.",
    action: "You cannot bid on more Cricketers.",
  },
  role_full: {
    problem: "You already have the most Cricketers allowed in this Role.",
    action: "Wait for a Lot in a different Role.",
  },
  overseas_full: {
    problem: "You already have the most Overseas Cricketers a Squad may hold.",
    action: "Bid on an Indian Cricketer instead.",
  },
  purse_reserve: {
    problem: "That bid would leave too little Purse to reach the Squad minimums.",
    action: "Save your Purse for the Roles you still need.",
  },
  squad_minimums: {
    problem: "That bid would leave too few Squad places to reach the minimums.",
    action: "Bid on a Role or origin you still need.",
  },
  xi_not_in_squad: {
    problem: "Someone in that XI is not in your Squad.",
    action: "Choose eleven Cricketers from your own Squad.",
  },
  xi_duplicate: {
    problem: "The same Cricketer is in your XI twice.",
    action: "Choose eleven different Cricketers.",
  },
  xi_overseas: {
    problem: "Your XI and Impact Player have more than four Overseas Cricketers between them.",
    action: "Swap an Overseas Cricketer for an Indian one.",
  },
  xi_bowling_options: {
    problem: "Your XI needs at least five bowling options.",
    action: "Swap a batter for a Bowler or an All-rounder who can bowl.",
  },
  impact_invalid: {
    problem: "The Impact Player must be one of the four on your bench.",
    action: "Choose someone who is not in your XI.",
  },
  impact_swap: {
    problem: "That Impact Player could not replace anyone and leave five bowling options.",
    action: "Choose an Impact Player who can bowl.",
  },
  captain_invalid: {
    problem: "The captain and vice captain must be two different members of your XI.",
    action: "Choose them from your eleven.",
  },
  too_late: {
    problem: "The Deadline has passed, so Franchises are final.",
    action: "Wait for the Admin to move the Lobby on.",
  },
  not_ready: {
    problem: "Not everyone is ready.",
    action: "Wait until every Participant has Locked a Franchise, or until the Deadline passes.",
  },
  removed: {
    problem: "The Admin removed you from this Lobby.",
    action: "You cannot rejoin it. Create a Lobby of your own or join another.",
  },
  franchise_taken: {
    problem: "Another Participant has already Locked that Franchise.",
    action: "Pick a different Franchise.",
  },
  not_locked: {
    problem: "You have not Locked a Franchise.",
    action: "Lock one first.",
  },
  already_locked: {
    problem: "You have already Locked a Franchise.",
    action: "Unlock it first to pick another.",
  },
};

/**
 * Finds the plain-language message for a refusal.
 *
 * @param code - The refusal reason the game gave.
 * @returns What went wrong and what to do about it.
 */
export function messageFor(code: ErrorCode): FriendlyMessage {
  return MESSAGES[code];
}

/** What someone is told after they leave, or drop out of, a Lobby that has not started: they may join again. */
export const LEFT_MESSAGE: FriendlyMessage = {
  problem: "You left the Lobby.",
  action: "You can join again with the code while the game has not started, or go back to Home.",
};
