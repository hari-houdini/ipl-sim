// Plain data only. The notice shown on every screen and the takedown page's contact details, in one place. The page's explanatory prose lives in takedown.astro.

/** The bold opening of the notice shown at the top of every screen. */
export const NOTICE_HEADLINE = "Unofficial fan project.";

/** The rest of the notice: who this game is not connected to. */
export const NOTICE_BODY =
  "Not affiliated with, endorsed by or connected to the IPL, the BCCI, any franchise or any player. Names are used as text only.";

/** The address of the takedown page. */
export const TAKEDOWN_PATH = "/takedown";

/** The words of the link to the takedown page. */
export const TAKEDOWN_LINK_TEXT = "Takedown and data";

/** Where a rights holder raises a concern: a public page that anyone can read, so no private details should go in it. */
export const TAKEDOWN_CONTACT_URL =
  "https://github.com/hari-houdini/ipl-sim/issues/new?title=Takedown%20request";

/** The words of the contact link. */
export const TAKEDOWN_CONTACT_TEXT = "Raise a takedown request on GitHub";

/** What a rights holder should put in a request, so it can be acted on quickly. */
export const TAKEDOWN_REQUEST_DETAILS: readonly string[] = [
  "Who you are and what right you hold (for example a trade mark, or your own name).",
  "Exactly which name or text in the game you are concerned about, and where you saw it.",
  "What you would like done about it.",
];

/** How many days the project aims to take to answer a takedown request. */
export const TAKEDOWN_REPLY_DAYS = 7;
