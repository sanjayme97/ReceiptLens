import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Receipt, SaveReceiptInput } from "./schema.js";

function dataDir(): string {
  return process.env.STORAGE_DATA_DIR ?? path.resolve("data");
}
export function uploadDir(): string {
  return path.join(dataDir(), "uploads");
}

async function ensureDirs() {
  await fs.mkdir(dataDir(), { recursive: true });
  await fs.mkdir(uploadDir(), { recursive: true });
}

async function readAll(): Promise<Receipt[]> {
  await ensureDirs();
  try {
    const raw = await fs.readFile(path.join(dataDir(), "receipts.json"), "utf8");
    return JSON.parse(raw) as Receipt[];
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

async function writeAll(receipts: Receipt[]) {
  await ensureDirs();
  await fs.writeFile(
    path.join(dataDir(), "receipts.json"),
    JSON.stringify(receipts, null, 2),
    "utf8"
  );
}

export async function listReceipts(): Promise<Receipt[]> {
  const all = await readAll();
  return [...all].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getReceipt(id: string): Promise<Receipt | null> {
  const all = await readAll();
  return all.find((r) => r.id === id) ?? null;
}

function withItemIds(input: SaveReceiptInput): Receipt["items"] {
  return input.items.map((item) => ({
    id: item.id ?? randomUUID(),
    name: item.name,
    amount: item.amount,
    needsReview: item.needsReview,
  }));
}

export async function createReceipt(input: SaveReceiptInput): Promise<Receipt> {
  const all = await readAll();
  const now = new Date().toISOString();
  const receipt: Receipt = {
    id: randomUUID(),
    merchant: input.merchant,
    date: input.date,
    items: withItemIds(input),
    subtotal: input.subtotal,
    tax: input.tax,
    discount: input.discount,
    tip: input.tip,
    total: input.total,
    imagePath: input.imagePath,
    needsReview: input.needsReview,
    createdAt: now,
    updatedAt: now,
  };
  all.push(receipt);
  await writeAll(all);
  return receipt;
}

export async function updateReceipt(
  id: string,
  input: SaveReceiptInput
): Promise<Receipt | null> {
  const all = await readAll();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const existing = all[idx];
  const updated: Receipt = {
    ...existing,
    merchant: input.merchant,
    date: input.date,
    items: withItemIds(input),
    subtotal: input.subtotal,
    tax: input.tax,
    discount: input.discount,
    tip: input.tip,
    total: input.total,
    imagePath: input.imagePath ?? existing.imagePath,
    needsReview: input.needsReview,
    updatedAt: new Date().toISOString(),
  };
  all[idx] = updated;
  await writeAll(all);
  return updated;
}

export async function deleteReceipt(id: string): Promise<boolean> {
  const all = await readAll();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) return false;
  all.splice(idx, 1);
  await writeAll(all);
  return true;
}
