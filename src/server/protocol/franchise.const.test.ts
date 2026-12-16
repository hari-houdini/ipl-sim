import { describe, expect, it } from "vitest";
import { ACCENTED_FRANCHISE_CODES } from "../../design/franchise-accents.const";
import { FRANCHISE_CODES, FRANCHISES } from "./franchise.const";
import { FranchiseCode, FranchiseInfo } from "./protocol.schema";

describe("the ten Franchises", () => {
  it("are ten distinct Franchises, each valid on the wire", () => {
    expect(FRANCHISES).toHaveLength(10);
    expect(new Set(FRANCHISE_CODES).size).toBe(10);
    for (const franchise of FRANCHISES) {
      expect(FranchiseInfo.parse(franchise)).toEqual(franchise);
      expect(FranchiseCode.safeParse(franchise.code).success).toBe(true);
    }
  });

  it("match the codes that have an accent colour, so the two lists cannot drift apart", () => {
    expect([...FRANCHISE_CODES].sort()).toEqual([...ACCENTED_FRANCHISE_CODES].sort());
  });
});
