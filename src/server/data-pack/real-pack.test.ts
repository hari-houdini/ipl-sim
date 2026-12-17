import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validatePack, visibleFacts } from "./data-pack.service";
import { BASE_PRICE_BY_RATING } from "./pack-build.const";

/** The committed real pack, read from disk as untrusted JSON, the way the game will load it. */
const raw: unknown = JSON.parse(
  readFileSync(new URL("./real-pack.data.json", import.meta.url), "utf8"),
);

describe("the committed real data pack", () => {
  /** The validator's verdict on the committed pack. */
  const result = validatePack(raw);

  it("passes the validator with the full rules (220 or more Cricketers, thirty Marquee)", () => {
    expect(result).toEqual({ ok: true, pack: expect.anything() });
  });

  it("lists a licence for every source, and every Cricketer points at one", () => {
    if (!result.ok) throw new Error("pack invalid");
    const { pack } = result;
    expect(pack.meta.sources.length).toBeGreaterThan(0);
    const ids = new Set(pack.meta.sources.map((source) => source.id));
    expect(pack.cricketers.every((cricketer) => ids.has(cricketer.sourceId))).toBe(true);
    for (const source of pack.meta.sources) expect(source.licence).toMatch(/ODC-By/);
  });

  it("lists the sources left out, each with a reason", () => {
    if (!result.ok) throw new Error("pack invalid");
    expect(result.pack.meta.excluded.length).toBeGreaterThan(0);
    for (const left of result.pack.meta.excluded) expect(left.reason).toMatch(/\S/);
  });

  it("records attribution and the advice to see an Indian IP lawyer in its notes", () => {
    if (!result.ok) throw new Error("pack invalid");
    const notes = result.pack.meta.notes.join("\n");
    expect(notes).toMatch(/Cricsheet/);
    expect(notes).toMatch(/Indian IP lawyer/);
  });

  it("does not call a capped Afghan player an Uncapped Indian", () => {
    if (!result.ok) throw new Error("pack invalid");
    const rashid = result.pack.cricketers.find((cricketer) => cricketer.name === "Rashid Khan");
    expect(rashid?.visible).toMatchObject({ country: "Afghanistan", capped: true });
  });

  it("follows the Base Price table for every Cricketer", () => {
    if (!result.ok) throw new Error("pack invalid");
    for (const { visible } of result.pack.cricketers) {
      const tier = BASE_PRICE_BY_RATING.find((row) => visible.overall >= row.minOverall);
      expect(visible.basePriceLakh).toBe(tier?.lakh);
    }
  });

  it("holds names and stats only: no field for a logo, photo or likeness, and no hidden skills in the visible facts", () => {
    if (!result.ok) throw new Error("pack invalid");
    expect(JSON.stringify(raw)).not.toMatch(/"[^"]*(logo|photo|image|crest|likeness)[^"]*":/i);
    expect(Object.keys(visibleFacts(result.pack.cricketers[0])).sort()).toEqual([
      "basePriceLakh",
      "capped",
      "country",
      "id",
      "name",
      "overall",
      "role",
    ]);
  });
});
