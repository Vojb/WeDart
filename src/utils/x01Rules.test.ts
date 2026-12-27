import { describe, expect, it } from "vitest";
import { isValidVisitScore, minCheckoutDarts } from "./x01Rules";

describe("isValidVisitScore", () => {
  it("rejects the totals three darts cannot make", () => {
    const impossible = [163, 166, 169, 172, 173, 175, 176, 178, 179];
    for (let s = 0; s <= 180; s++) {
      expect(isValidVisitScore(s)).toBe(!impossible.includes(s));
    }
    expect(isValidVisitScore(181)).toBe(false);
    expect(isValidVisitScore(-1)).toBe(false);
  });
});

describe("minCheckoutDarts (double out)", () => {
  it("knows the one-dart finishes", () => {
    expect(minCheckoutDarts(40, true)).toBe(1);
    expect(minCheckoutDarts(50, true)).toBe(1);
    expect(minCheckoutDarts(41, true)).toBe(2);
  });

  it("needs three darts for 141 and 170, two for 110 and 100", () => {
    expect(minCheckoutDarts(141, true)).toBe(3);
    expect(minCheckoutDarts(170, true)).toBe(3);
    expect(minCheckoutDarts(110, true)).toBe(2);
    expect(minCheckoutDarts(100, true)).toBe(2);
    expect(minCheckoutDarts(99, true)).toBe(3);
  });

  it("has no finish for bogey numbers or above 170", () => {
    for (const s of [159, 162, 163, 165, 166, 168, 169, 171, 180]) {
      expect(minCheckoutDarts(s, true)).toBeNull();
    }
    expect(minCheckoutDarts(1, true)).toBeNull();
  });
});

describe("minCheckoutDarts (single out)", () => {
  it("lets any dart finish", () => {
    expect(minCheckoutDarts(1, false)).toBe(1);
    expect(minCheckoutDarts(57, false)).toBe(1);
    expect(minCheckoutDarts(61, false)).toBe(2);
    expect(minCheckoutDarts(180, false)).toBe(3);
    expect(minCheckoutDarts(179, false)).toBeNull();
  });
});
