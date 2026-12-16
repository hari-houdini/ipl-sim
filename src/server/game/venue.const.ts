// Plain data only. Ground names are public facts, written as text with no logos or photos (ADR 0001).
import type { Pitch } from "../match/match.types";

/** A ground and its hidden pitch tendency, which Participants only ever see as a one-line hint. */
export const VENUES: Record<string, { ground: string; pitch: Pitch }> = {
  CSK: { ground: "MA Chidambaram Stadium", pitch: "spin" },
  MI: { ground: "Wankhede Stadium", pitch: "pace" },
  RCB: { ground: "M Chinnaswamy Stadium", pitch: "flat" },
  KKR: { ground: "Eden Gardens", pitch: "spin" },
  DC: { ground: "Arun Jaitley Stadium", pitch: "flat" },
  PBKS: { ground: "Maharaja Yadavindra Singh Stadium", pitch: "pace" },
  RR: { ground: "Sawai Mansingh Stadium", pitch: "spin" },
  SRH: { ground: "Rajiv Gandhi International Stadium", pitch: "flat" },
  GT: { ground: "Narendra Modi Stadium", pitch: "pace" },
  LSG: { ground: "BRSABV Ekana Stadium", pitch: "spin" },
};

/** The one-line hint shown for each kind of pitch. */
export const PITCH_HINTS: Record<Pitch, string> = {
  pace: "Expect some help for the fast bowlers.",
  spin: "Expect the ball to grip and turn.",
  flat: "Expect a true pitch with plenty of runs.",
};
