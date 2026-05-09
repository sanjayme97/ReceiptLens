import { describe, it, expect } from "vitest";
import { ParsedReceiptSchema } from "../schema.js";

describe("ParsedReceiptSchema", () => {
  it("accepts a valid minimal receipt", () => {
    const result = ParsedReceiptSchema.safeParse({
      merchant: "Test Store",
      date: "2024-11-15",
      items: [{ name: "Coffee", amount: 3.50 }],
      total: 3.50,
    });
    expect(result.success).toBe(true);
  });

  it("accepts null for unknown fields", () => {
    const result = ParsedReceiptSchema.safeParse({
      merchant: null,
      date: null,
      items: [],
      total: null,
    });
    expect(result.success).toBe(true);
  });

  it("accepts needsReview flags on items and top-level", () => {
    const result = ParsedReceiptSchema.safeParse({
      merchant: "Blurry Shop",
      date: null,
      items: [{ name: "???", amount: null, needsReview: true }],
      total: null,
      needsReview: { merchant: true, total: true },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.items[0].needsReview).toBe(true);
      expect(result.data.needsReview?.merchant).toBe(true);
    }
  });

  it("rejects missing required fields", () => {
    const result = ParsedReceiptSchema.safeParse({ merchant: "X", date: null });
    expect(result.success).toBe(false);
  });

  it("rejects items with wrong amount type", () => {
    const result = ParsedReceiptSchema.safeParse({
      merchant: "X",
      date: null,
      items: [{ name: "Coffee", amount: "3.50" }],
      total: 3.50,
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-object payload", () => {
    expect(ParsedReceiptSchema.safeParse("not json at all").success).toBe(false);
    expect(ParsedReceiptSchema.safeParse(null).success).toBe(false);
  });
});