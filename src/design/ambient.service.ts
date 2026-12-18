import { PHASES } from "../server/protocol/phase-flow.const";
import { ACCENTED_FRANCHISE_CODES } from "./franchise-accents.const";

/** The two things a page can tell the ambient background; both are optional. */
export interface AmbientInput {
  /** The Lobby's current Phase, such as "auction". Leave out when the page does not know it. */
  phase?: string;
  /** The Franchise code the Participant has Locked, such as "CSK". Leave out until one is Locked. */
  franchise?: string;
}

/**
 * Works out the `data-phase` and `data-franchise` attributes for the page's root element.
 * The stylesheet reads them to pick the background's colour and mood; anything unknown is dropped, so a page with nothing to say always paints the same neutral frame.
 *
 * @param input - The Phase and Locked Franchise the page knows about, if any.
 * @returns The attributes to put on `<html>`.
 */
export function ambientAttributes(input: AmbientInput): Record<string, string> {
  const attributes: Record<string, string> = {};
  const { phase, franchise } = input;
  if (phase && (PHASES as readonly string[]).includes(phase)) attributes["data-phase"] = phase;
  if (franchise && (ACCENTED_FRANCHISE_CODES as readonly string[]).includes(franchise)) {
    attributes["data-franchise"] = franchise;
  }
  return attributes;
}
