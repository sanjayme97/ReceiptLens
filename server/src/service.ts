import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { parseReceiptImage } from "./llm.js";
import type { ParsedReceipt } from "./schema.js";
import {
  uploadDir,
  listReceipts as storageList,
  getReceipt as storageGet,
  createReceipt as storageCreate,
  updateReceipt as storageUpdate,
  deleteReceipt as storageDelete,
} from "./storage.js";
import type { SaveReceiptInput, Receipt } from "./schema.js";

interface UploadedImage {
  imagePath: string;
  mediaType: "image/jpeg" | "image/png";
}

async function saveUploadedImage(file: Express.Multer.File): Promise<UploadedImage> {
  const mediaType: "image/jpeg" | "image/png" =
    file.mimetype === "image/png" ? "image/png" : "image/jpeg";
  const ext = mediaType === "image/png" ? ".png" : ".jpg";
  const fileName = `${randomUUID()}${ext}`;
  await fs.mkdir(uploadDir(), { recursive: true });
  await fs.writeFile(path.join(uploadDir(), fileName), file.buffer);
  return { imagePath: `/uploads/${fileName}`, mediaType };
}

export interface ParseReceiptResult {
  parsed: ParsedReceipt;
  imagePath: string;
  retried: boolean;
}

export async function parseReceipt(
  file: Express.Multer.File
): Promise<ParseReceiptResult> {
  const { imagePath, mediaType } = await saveUploadedImage(file);
  const result = await parseReceiptImage({
    imageBase64: file.buffer.toString("base64"),
    mediaType,
  });
  return { parsed: result.data, imagePath, retried: result.retried };
}

export function listReceipts(): Promise<Receipt[]> {
  return storageList();
}

export function getReceipt(id: string): Promise<Receipt | null> {
  return storageGet(id);
}

export function createReceipt(input: SaveReceiptInput): Promise<Receipt> {
  return storageCreate(input);
}

export function updateReceipt(id: string, input: SaveReceiptInput): Promise<Receipt | null> {
  return storageUpdate(id, input);
}

export function deleteReceipt(id: string): Promise<boolean> {
  return storageDelete(id);
}