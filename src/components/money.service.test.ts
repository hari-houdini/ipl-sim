import { describe, expect, it } from "vitest";
import { formatLakh } from "./money.service";

describe("writing prices", () => {
  it("writes lakh below a crore", () => {
    expect(formatLakh(20)).toBe("₹20 lakh");
    expect(formatLakh(95)).toBe("₹95 lakh");
  });

  it("writes crore from a crore up, with a decimal only when needed", () => {
    expect(formatLakh(100)).toBe("₹1 crore");
    expect(formatLakh(150)).toBe("₹1.5 crore");
    expect(formatLakh(225)).toBe("₹2.25 crore");
    expect(formatLakh(10_000)).toBe("₹100 crore");
  });
});
