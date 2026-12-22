import { describe, expect, it } from "vitest";
import { nextBidLakh } from "./price-ladder.service";

describe("the price ladder", () => {
  it("opens at the Base Price", () => {
    expect(nextBidLakh(null, 20)).toBe(20);
    expect(nextBidLakh(null, 200)).toBe(200);
  });

  it("goes up by 5 lakh until ₹1 crore", () => {
    expect(nextBidLakh(20, 20)).toBe(25);
    expect(nextBidLakh(95, 20)).toBe(100);
  });

  it("then by 10 lakh until ₹2 crore", () => {
    expect(nextBidLakh(100, 20)).toBe(110);
    expect(nextBidLakh(190, 20)).toBe(200);
  });

  it("then by 25 lakh", () => {
    expect(nextBidLakh(200, 20)).toBe(225);
    expect(nextBidLakh(1000, 20)).toBe(1025);
  });
});
