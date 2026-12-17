// Server-only. The data pack is loaded and checked on the server; browsers never receive it whole.
import { z } from "zod";
import { CricketerRole, FranchiseCode } from "../protocol/protocol.schema";

/** A neutral, meaning-free identifier such as `c-007`. The engine and screens use only these. */
const NeutralId = z.string().regex(/^[a-z]-[a-z0-9-]+$/, "must look like c-001");

/** The four playing categories of a Cricketer. */
export const Role = CricketerRole;

/** The allowed starting prices in lakh (20 lakh up to 2 crore). */
export const BASE_PRICE_TIERS_LAKH = [20, 30, 50, 75, 100, 150, 200] as const;

/** A score from 0 to 100. */
const Score = z.number().int().min(0).max(100);

/** Where a piece of data came from and the licence that allows us to reuse it. */
export const Source = z.object({
  id: z.string().min(1).max(32),
  name: z.string().min(1),
  url: z.url(),
  licence: z.string().trim().min(1, "every source needs a licence"),
});

/** A source that was looked at and not used, with why. */
export const ExcludedSource = z.object({
  name: z.string().min(1),
  url: z.url(),
  reason: z.string().min(1),
});

/** One Franchise: neutral id, short code (such as MI) and display name. */
export const FranchiseRecord = z.object({
  id: NeutralId,
  code: FranchiseCode,
  name: z.string().min(1),
});

/** The facts every Participant may see about a Cricketer. */
export const VisibleFacts = z.object({
  role: Role,
  country: z.string().min(1),
  capped: z.boolean(),
  basePriceLakh: z
    .number()
    .refine(
      (n) => (BASE_PRICE_TIERS_LAKH as readonly number[]).includes(n),
      "must be an allowed price tier",
    ),
  overall: Score.min(1),
});

/** The finer skills the simulation uses. These stay on the server and are never shown. */
export const HiddenAttributes = z.object({
  batting: Score,
  bowling: Score,
  fielding: Score,
  consistency: Score,
  clutch: Score,
});

/** One Cricketer. The `visible` and `hidden` parts are kept apart on purpose. */
export const CricketerRecord = z.object({
  id: NeutralId,
  name: z.string().min(1),
  sourceId: z.string().min(1),
  visible: VisibleFacts,
  hidden: HiddenAttributes,
});

/** A ground: the home Franchise's, with how its pitch tends to play (pace, spin or flat). */
export const VenueRecord = z.object({
  id: NeutralId,
  name: z.string().min(1),
  homeFranchiseId: NeutralId,
  pitch: z.enum(["pace", "spin", "flat"]),
});

/** The whole data pack: franchises, Cricketers, venues and the sources behind them. */
export const Pack = z.object({
  meta: z.object({
    name: z.string().min(1),
    version: z.number().int().positive(),
    sources: z.array(Source),
    /** Plain-words notes for people: attribution, how ratings were made, legal advice. */
    notes: z.array(z.string().min(1)).default([]),
    /** Sources looked at and left out, with the reason (for example a licence that could not be confirmed). */
    excluded: z.array(ExcludedSource).default([]),
  }),
  franchises: z.array(FranchiseRecord),
  cricketers: z.array(CricketerRecord),
  venues: z.array(VenueRecord),
});

/** A data pack, as a TypeScript type. */
export type Pack = z.infer<typeof Pack>;
/** One Cricketer record, as a TypeScript type. */
export type CricketerRecord = z.infer<typeof CricketerRecord>;
