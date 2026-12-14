import { describe, expect, it } from "vitest";
import { FULL_RULES, validatePack, visibleFacts } from "./data-pack.service";
import { devPack, FIXTURE_RULES } from "./dev-pack.const";

/**
 * Makes an independent deep copy of the fixture so a test can break it safely.
 *
 * @returns A fresh copy of the dev pack.
 */
const copy = () => structuredClone(devPack) as typeof devPack;

/**
 * Validates a pack with the fixture's small-scale rules and returns the failure list.
 *
 * @param pack - The pack to check; may be deliberately broken.
 * @returns The list of validation issues, empty when the pack passes.
 */
function issuesFor(pack: unknown) {
  const r = validatePack(pack, FIXTURE_RULES);
  return r.ok ? [] : r.issues;
}

describe("data pack validator", () => {
  it("accepts the dev fixture pack", () => {
    expect(validatePack(devPack, FIXTURE_RULES)).toMatchObject({ ok: true });
  });

  it("rejects the fixture under the full-size rules (it is far too small)", () => {
    const r = validatePack(devPack, FULL_RULES);
    expect(r.ok).toBe(false);
    const rules = r.ok ? [] : r.issues.map((i) => i.rule);
    expect(rules).toEqual(
      expect.arrayContaining(["franchise-count", "cricketer-count", "marquee-count"]),
    );
  });

  it("names the record and rule for a malformed Cricketer", () => {
    const p = copy();
    (p.cricketers[2].visible as { overall: number }).overall = 140;
    const hit = issuesFor(p).find((i) => i.rule === "schema");
    expect(hit?.record).toContain("cricketers.2.visible.overall");
  });

  it("rejects duplicate Cricketer ids", () => {
    const p = copy();
    p.cricketers[1].id = p.cricketers[0].id;
    expect(issuesFor(p)).toContainEqual(
      expect.objectContaining({ rule: "unique-id", record: p.cricketers[0].id }),
    );
  });

  it("rejects a Cricketer whose source has no entry", () => {
    const p = copy();
    p.cricketers[0].sourceId = "ghost";
    expect(issuesFor(p)).toContainEqual(
      expect.objectContaining({ rule: "known-source", record: p.cricketers[0].id }),
    );
  });

  it("requires a licence for every source", () => {
    const p = copy();
    p.meta.sources[0].licence = "   ";
    expect(issuesFor(p)).toContainEqual(
      expect.objectContaining({ rule: "schema", record: "meta.sources.0.licence" }),
    );
  });

  it("rejects a venue whose home Franchise does not exist", () => {
    const p = copy();
    p.venues[0].homeFranchiseId = "f-99";
    expect(issuesFor(p)).toContainEqual(
      expect.objectContaining({ rule: "known-franchise", record: p.venues[0].id }),
    );
  });

  it("rejects an overseas Cricketer marked Uncapped", () => {
    const p = copy();
    const o = p.cricketers.find((c) => c.visible.country !== "India");
    if (!o) throw new Error("fixture needs an overseas Cricketer");
    o.visible.capped = false;
    expect(issuesFor(p)).toContainEqual(
      expect.objectContaining({ rule: "overseas-capped", record: o.id }),
    );
  });

  it("flags a missing Role spread", () => {
    const p = copy();
    for (const c of p.cricketers) if (c.visible.role === "Wicketkeeper") c.visible.role = "Batter";
    expect(issuesFor(p)).toContainEqual(
      expect.objectContaining({ rule: "role-spread", record: "Wicketkeeper" }),
    );
  });

  it("flags too few Overseas or Uncapped Indian Cricketers", () => {
    const p = copy();
    for (const c of p.cricketers) {
      c.visible.country = "India";
      c.visible.capped = true;
    }
    const rules = issuesFor(p).map((i) => i.rule);
    expect(rules).toEqual(expect.arrayContaining(["overseas-count", "uncapped-indian-count"]));
  });

  it("requires the Marquee threshold of Cricketers", () => {
    const p = copy();
    p.cricketers = p.cricketers.slice(0, FIXTURE_RULES.marquee - 1);
    expect(issuesFor(p)).toContainEqual(expect.objectContaining({ rule: "cricketer-count" }));
  });

  it("rejects duplicate Franchise codes", () => {
    const p = copy();
    p.franchises[1].code = p.franchises[0].code;
    expect(issuesFor(p)).toContainEqual(
      expect.objectContaining({ rule: "unique-code", record: p.franchises[1].id }),
    );
  });

  it("flags a tie at the Marquee cut-off", () => {
    const p = copy();
    const sorted = [...p.cricketers].sort((a, b) => b.visible.overall - a.visible.overall);
    sorted[FIXTURE_RULES.marquee].visible.overall =
      sorted[FIXTURE_RULES.marquee - 1].visible.overall;
    expect(issuesFor(p).map((i) => i.rule)).toContain("marquee-tie");
  });

  it("rejects a non-object pack without throwing", () => {
    expect(validatePack(null, FIXTURE_RULES).ok).toBe(false);
    expect(validatePack("nope", FIXTURE_RULES).ok).toBe(false);
  });

  it("keeps hidden attributes out of the visible facts", () => {
    const facts = visibleFacts(devPack.cricketers[0]);
    expect(JSON.stringify(facts)).not.toMatch(/hidden|batting|bowling|clutch/i);
    expect(Object.keys(facts).sort()).toEqual(
      ["basePriceLakh", "capped", "country", "id", "name", "overall", "role"].sort(),
    );
  });
});
