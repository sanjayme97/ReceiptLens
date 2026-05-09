import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createReceipt, getReceipt, listReceipts } from "../storage.js";

describe("storage", () => {
  beforeEach(async () => {
    const tmp = await mkdtemp(path.join(tmpdir(), "receipt-test-"));
    process.env.STORAGE_DATA_DIR = tmp;
  });

  afterEach(async () => {
    const dir = process.env.STORAGE_DATA_DIR;
    delete process.env.STORAGE_DATA_DIR;
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it("returns empty list when no receipts saved", async () => {
    expect(await listReceipts()).toEqual([]);
  });

  it("saves and retrieves a receipt by id", async () => {
    const saved = await createReceipt({
      merchant: "Test Store",
      date: "2024-11-15",
      items: [{ name: "Coffee", amount: 3.50 }],
      total: 3.50,
    });
    expect(saved.id).toBeTruthy();
    expect(saved.merchant).toBe("Test Store");

    const fetched = await getReceipt(saved.id);
    expect(fetched?.merchant).toBe("Test Store");
    expect(fetched?.total).toBe(3.50);
  });

  it("lists receipts sorted newest first", async () => {
    const a = await createReceipt({ merchant: "First",  date: null, items: [], total: 1 });
    const b = await createReceipt({ merchant: "Second", date: null, items: [], total: 2 });

    const list = await listReceipts();
    expect(list[0].id).toBe(b.id);
    expect(list[1].id).toBe(a.id);
  });

  it("returns null for unknown id", async () => {
    expect(await getReceipt("does-not-exist")).toBeNull();
  });
});