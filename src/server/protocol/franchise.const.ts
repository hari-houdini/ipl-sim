// Plain data only (no schema library at runtime), so browser code may import this file. The type comes from the schema.
import type { FranchiseInfo } from "./protocol.schema";

/** The ten Franchises a Lobby always ends up with, in the order they are listed. Plain data, checked against the schema in its test. */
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
