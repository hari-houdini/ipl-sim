import { describe, expect, it } from "vitest";
import { isNameAllowed } from "./display-name.service";

describe("display-name filter", () => {
  it("allows ordinary names", () => {
    for (const name of ["Hari", "Ann Lee", "Scunthorpe FC", "classic-xi", "Dr. Smith"]) {
      expect(isNameAllowed(name)).toBe(true);
    }
  });

  it("refuses profanity, including simple disguises", () => {
    for (const name of ["shit", "SHIT", "sh1t", "b!tch", "big_fuck", "a$$hole"]) {
      expect(isNameAllowed(name)).toBe(false);
    }
  });
});
