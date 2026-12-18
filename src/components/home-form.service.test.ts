import { describe, expect, it } from "vitest";
import { checkCreate, checkJoin, cleanCode, firstToFix } from "./home-form.service";

describe("cleanCode", () => {
  it("turns what is typed into capitals", () => {
    expect(cleanCode("abc234")).toBe("ABC234");
  });
});

describe("checkCreate", () => {
  it("accepts a name", () => {
    expect(checkCreate("Hari")).toEqual({});
  });

  it("asks for a name when it is empty or only spaces", () => {
    expect(checkCreate("   ").name?.problem).toMatch(/display name/i);
    expect(checkCreate("").name?.action).toMatch(/1 to 24/);
  });
});

describe("checkJoin", () => {
  it("accepts a good code and a name, whatever the case", () => {
    expect(checkJoin("abc234", "Ann")).toEqual({});
  });

  it("rejects a code of the wrong length or with look-alike characters", () => {
    expect(checkJoin("AB1", "Ann").code?.action).toMatch(/six letters and numbers/);
    expect(checkJoin("ABCDE0", "Ann").code).toBeDefined();
  });

  it("reports the code and the name together", () => {
    const problems = checkJoin("", "");
    expect(problems.code).toBeDefined();
    expect(problems.name).toBeDefined();
  });
});

describe("firstToFix", () => {
  it("picks the code before the name, the order they appear on the form", () => {
    expect(firstToFix(checkJoin("", ""))).toBe("code");
  });

  it("picks the name when only the name is wrong", () => {
    expect(firstToFix(checkJoin("ABC234", ""))).toBe("name");
  });

  it("picks nothing when there is no problem", () => {
    expect(firstToFix({})).toBeNull();
  });
});
