// Plain data only (no schema library), so browser code may import this file at runtime.

/** One Franchise as shown to people: its short code and its full name. Names and codes only, never logos (CONTEXT.md). */
export interface FranchiseInfo {
  /** The short code that stands in for the Franchise everywhere, such as MI. */
  code: string;
  /** The full name, such as Mumbai Indians. */
  name: string;
}

/** The ten Franchises a Lobby always ends up with, in the order they are listed. Plain data, so it is not a schema. */
export const FRANCHISES: readonly FranchiseInfo[] = [
  { code: "CSK", name: "Chennai Super Kings" },
  { code: "MI", name: "Mumbai Indians" },
  { code: "RCB", name: "Royal Challengers Bengaluru" },
  { code: "KKR", name: "Kolkata Knight Riders" },
  { code: "DC", name: "Delhi Capitals" },
  { code: "PBKS", name: "Punjab Kings" },
  { code: "RR", name: "Rajasthan Royals" },
  { code: "SRH", name: "Sunrisers Hyderabad" },
  { code: "GT", name: "Gujarat Titans" },
  { code: "LSG", name: "Lucknow Super Giants" },
];

/** Just the codes of the ten Franchises. */
export const FRANCHISE_CODES: readonly string[] = FRANCHISES.map((franchise) => franchise.code);
