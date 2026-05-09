import { describe, it, expect } from "vitest";
import { calcMismatch } from "../utils";

describe("calcMismatch", () => {
  it("returns false when total is null", () => {
    expect(calcMismatch(10, 1, 0, 0, null, 2)).toBe(false);
  });

  it("returns false when there are no items", () => {
    expect(calcMismatch(0, 0, 0, 0, 10, 0)).toBe(false);
  });

  it("returns false when items + tax match total within tolerance", () => {
    // 9.99 + 0.80 = 10.79, total = 10.80 — diff 0.01, within $0.50
    expect(calcMismatch(9.99, 0.80, 0, 0, 10.80, 2)).toBe(false);
  });

  it("returns true when items don't add up to total", () => {
    // 17.49 + 1.40 = 18.89, total = 22.00 — diff 3.11
    expect(calcMismatch(17.49, 1.40, 0, 0, 22.00, 3)).toBe(true);
  });

  it("accounts for tip and discount", () => {
    // 10 + 1 tip - 2 discount = 9, total = 9 — exact match
    expect(calcMismatch(10, 0, 1, 2, 9, 1)).toBe(false);
  });
});