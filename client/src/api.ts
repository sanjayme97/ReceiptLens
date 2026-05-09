import type { ParseResponse, Receipt } from "./types";

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) msg = body.error;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export async function parseImage(file: File): Promise<ParseResponse> {
  const fd = new FormData();
  fd.append("image", file);
  const res = await fetch("/api/receipts/parse", { method: "POST", body: fd });
  return handle<ParseResponse>(res);
}

export async function listReceipts(): Promise<Receipt[]> {
  return handle<Receipt[]>(await fetch("/api/receipts"));
}

export async function getReceipt(id: string): Promise<Receipt> {
  return handle<Receipt>(await fetch(`/api/receipts/${id}`));
}

export async function createReceipt(
  body: Omit<Receipt, "id" | "createdAt" | "updatedAt">
): Promise<Receipt> {
  const res = await fetch("/api/receipts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return handle<Receipt>(res);
}

export async function updateReceipt(
  id: string,
  body: Omit<Receipt, "id" | "createdAt" | "updatedAt">
): Promise<Receipt> {
  const res = await fetch(`/api/receipts/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return handle<Receipt>(res);
}

export async function deleteReceipt(id: string): Promise<void> {
  await handle<{ ok: boolean }>(
    await fetch(`/api/receipts/${id}`, { method: "DELETE" })
  );
}
