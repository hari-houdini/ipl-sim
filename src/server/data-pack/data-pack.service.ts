import { type CricketerRecord, Pack } from "./data-pack.schema";

/** The size and balance a pack must reach. */
export type PackRules = {
  /** Exact number of Franchises. */
  franchises: number;
  /** Minimum number of Cricketers in the pool. */
  cricketers: number;
  /** Size of the Marquee Set (the highest-rated Cricketers). */
  marquee: number;
  /** Minimum Cricketers needed in each Role. */
  perRole: Record<"Batter" | "Wicketkeeper" | "All-rounder" | "Bowler", number>;
  /** Minimum Indian Cricketers who are Uncapped. */
  uncappedIndians: number;
  /** Minimum Overseas Cricketers. */
  overseas: number;
  /** Minimum venues. */
  venues: number;
};

/** One reason a pack failed: which rule, which record, and a plain message. */
export type PackIssue = { rule: string; record: string; message: string };

/** The result of checking a pack: the typed pack, or every problem found. */
export type PackResult = { ok: true; pack: Pack } | { ok: false; issues: PackIssue[] };

/**
 * Requirements for the real pack: ten Franchises, about 220 Cricketers (ten Squads of fifteen with
 * the Role spread), thirty Marquee, and enough Overseas and Uncapped Indians to fill every Squad.
 */
export const FULL_RULES: PackRules = {
  franchises: 10,
  cricketers: 220,
  marquee: 30,
  perRole: { Batter: 30, Wicketkeeper: 20, "All-rounder": 20, Bowler: 40 },
  uncappedIndians: 40,
  overseas: 40,
  venues: 5,
};

/**
 * Checks a data pack's shape first, then its counts, Role spread, Marquee, Overseas and Uncapped
 * ratios, and licences. Every failure names the record and the rule that failed.
 *
 * @param input - The unchecked pack, for example parsed from JSON.
 * @param rules - The size requirements to check against. Defaults to the real pack's.
 * @returns The typed pack when valid, otherwise the full list of issues.
 */
export function validatePack(input: unknown, rules: PackRules = FULL_RULES): PackResult {
  const parsed = Pack.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((i) => ({
        rule: "schema",
        record: i.path.join(".") || "pack",
        message: i.message,
      })),
    };
  }
  const pack = parsed.data;
  const issues: PackIssue[] = [];
  const add = (rule: string, record: string, message: string) =>
    issues.push({ rule, record, message });

  if (pack.franchises.length !== rules.franchises)
    add(
      "franchise-count",
      "pack",
      `needs exactly ${rules.franchises} Franchises, found ${pack.franchises.length}`,
    );
  if (pack.cricketers.length < rules.cricketers)
    add(
      "cricketer-count",
      "pack",
      `needs at least ${rules.cricketers} Cricketers, found ${pack.cricketers.length}`,
    );
  if (pack.cricketers.length < rules.marquee)
    add(
      "marquee-count",
      "pack",
      `needs at least ${rules.marquee} Cricketers to form the Marquee Set`,
    );
  if (pack.venues.length < rules.venues)
    add("venue-count", "pack", `needs at least ${rules.venues} venues`);

  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const id of [
    ...pack.franchises.map((f) => f.id),
    ...pack.cricketers.map((c) => c.id),
    ...pack.venues.map((v) => v.id),
  ]) {
    if (seen.has(id)) dupes.add(id);
    seen.add(id);
  }
  for (const id of dupes) add("unique-id", id, "this id is used more than once");
  const codes = new Set<string>();
  for (const f of pack.franchises) {
    if (codes.has(f.code))
      add("unique-code", f.id, `Franchise code ${f.code} is used more than once`);
    codes.add(f.code);
  }

  const franchiseIds = new Set(pack.franchises.map((f) => f.id));
  for (const v of pack.venues)
    if (!franchiseIds.has(v.homeFranchiseId))
      add("known-franchise", v.id, `home Franchise "${v.homeFranchiseId}" does not exist`);

  const sources = new Set(pack.meta.sources.map((s) => s.id));
  for (const c of pack.cricketers) {
    if (!sources.has(c.sourceId))
      add("known-source", c.id, `source "${c.sourceId}" has no entry in meta.sources`);
    if (c.visible.country !== "India" && !c.visible.capped)
      add("overseas-capped", c.id, "an Overseas Cricketer must be marked capped");
  }

  for (const [role, min] of Object.entries(rules.perRole)) {
    const n = pack.cricketers.filter((c) => c.visible.role === role).length;
    if (n < min) add("role-spread", role, `needs at least ${min} ${role}s, found ${n}`);
  }
  const overseas = pack.cricketers.filter((c) => c.visible.country !== "India").length;
  if (overseas < rules.overseas)
    add("overseas-count", "pack", `needs at least ${rules.overseas} Overseas, found ${overseas}`);
  const uncapped = pack.cricketers.filter(
    (c) => c.visible.country === "India" && !c.visible.capped,
  ).length;
  if (uncapped < rules.uncappedIndians)
    add(
      "uncapped-indian-count",
      "pack",
      `needs at least ${rules.uncappedIndians} Uncapped Indians, found ${uncapped}`,
    );

  const byRating = [...pack.cricketers].sort((a, b) => b.visible.overall - a.visible.overall);
  const edge = byRating[rules.marquee - 1];
  const next = byRating[rules.marquee];
  if (edge && next && edge.visible.overall === next.visible.overall)
    add(
      "marquee-tie",
      edge.id,
      `the Marquee cut-off is a tie at rating ${edge.visible.overall}; break it`,
    );

  return issues.length ? { ok: false, issues } : { ok: true, pack };
}

/**
 * Picks only the facts Participants may see, leaving the hidden skills behind. This is the first
 * step of building a safe view model of a Cricketer.
 *
 * @param c - A full Cricketer record.
 * @returns The id, name and visible facts, with no hidden attributes.
 */
export function visibleFacts(c: CricketerRecord) {
  return { id: c.id, name: c.name, ...c.visible };
}
