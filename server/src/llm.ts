import Anthropic from "@anthropic-ai/sdk";
import { ParsedReceipt, ParsedReceiptSchema } from "./schema.js";

export interface ParseInput {
  imageBase64: string;
  mediaType: "image/jpeg" | "image/png";
}

export interface ParseResult {
  data: ParsedReceipt;
  rawAttempts: string[];
  retried: boolean;
}

// Any future provider implements this interface and plugs into createParser() below.
interface ReceiptParser {
  parse(input: ParseInput): Promise<ParseResult>;
}

// ── shared helpers ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a precise receipt parser. You will be given a photo of a receipt and must return ONLY valid JSON matching this exact shape:

{
  "merchant": string | null,
  "date": string | null,                 // ISO format YYYY-MM-DD if possible, else best-effort string, else null
  "items": [
    { "name": string, "amount": number | null, "needsReview": boolean (optional) }
  ],
  "subtotal": number | null,             // optional; omit or null if not shown on receipt
  "tax": number | null,                  // optional; sum of all tax lines
  "discount": number | null,             // optional; bill-level discount as a POSITIVE number (e.g. "loyalty -5.00" -> 5.00)
  "tip": number | null,                  // optional; tip / gratuity / service charge if shown
  "total": number | null,
  "needsReview": { "merchant"?: boolean, "date"?: boolean, "total"?: boolean } (optional)
}

Strict rules:
- Extract only information visibly present on the receipt. Never invent values.
- Use null for any field you cannot read confidently. Omit "subtotal"/"tax"/"discount"/"tip" entirely or set them to null when the receipt does not show them.
- "items" should contain only purchased line items the customer bought. DO NOT include subtotal, tax, service charge, tip, discount, or total as items.
- "amount" is the final charged price for that line item as a number (no currency symbol, no commas).
- "discount" is the bill-level discount expressed as a POSITIVE number to be subtracted (a "-5.00" loyalty line becomes 5.00 here).
- "total" is the grand total paid as a number.
- The math should approximately satisfy: sum(items) + (tax ?? 0) + (tip ?? 0) - (discount ?? 0) ≈ total.
- If a field is present but you are unsure, include it and set the corresponding "needsReview": true.
- Return JSON ONLY. No markdown fences, no commentary.`;

const RETRY_INSTRUCTION =
  "Your previous output was not valid JSON matching the required schema. Return ONLY a single JSON object matching the schema. No markdown fences, no commentary.";

function extractJson(text: string): string {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) return fenceMatch[1].trim();
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) {
    return trimmed.slice(first, last + 1);
  }
  return trimmed;
}

function tryParse(text: string): ParsedReceipt | null {
  try {
    const obj = JSON.parse(extractJson(text));
    const parsed = ParsedReceiptSchema.safeParse(obj);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// ── Anthropic provider ────────────────────────────────────────────────────────

class AnthropicParser implements ReceiptParser {
  private client: Anthropic;
  private model: string;

  constructor() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error(
        "ANTHROPIC_API_KEY is not set. Copy .env.example to .env and add a key."
      );
    }
    this.client = new Anthropic({ apiKey });
    this.model = process.env.LLM_MODEL || "claude-sonnet-4-6";
  }

  async parse(input: ParseInput): Promise<ParseResult> {
    const userContent = [
      {
        type: "image" as const,
        source: {
          type: "base64" as const,
          media_type: input.mediaType,
          data: input.imageBase64,
        },
      },
      {
        type: "text" as const,
        text: "Parse this receipt and return JSON matching the schema.",
      },
    ];

    const rawAttempts: string[] = [];

    const first = await this.client.messages.create({
      model: this.model,
      max_tokens: 1500,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userContent }],
    });

    const firstText = first.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    rawAttempts.push(firstText);

    const firstParsed = tryParse(firstText);
    if (firstParsed) {
      return { data: firstParsed, rawAttempts, retried: false };
    }

    // single retry with stricter instruction
    const second = await this.client.messages.create({
      model: this.model,
      max_tokens: 1500,
      system: SYSTEM_PROMPT,
      messages: [
        { role: "user", content: userContent },
        { role: "assistant", content: firstText || "(no output)" },
        { role: "user", content: RETRY_INSTRUCTION },
      ],
    });

    const secondText = second.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    rawAttempts.push(secondText);

    const secondParsed = tryParse(secondText);
    if (secondParsed) {
      return { data: secondParsed, rawAttempts, retried: true };
    }

    throw new Error(
      "LLM returned output that did not match the receipt schema after one retry."
    );
  }
}

// ── factory ───────────────────────────────────────────────────────────────────

function createParser(): ReceiptParser {
  const provider = process.env.LLM_PROVIDER || "anthropic";
  if (provider === "anthropic") return new AnthropicParser();
  throw new Error(
    `Unsupported LLM_PROVIDER: "${provider}". Only "anthropic" is supported.`
  );
}

// ── public API (index.ts is unchanged) ───────────────────────────────────────

export async function parseReceiptImage(input: ParseInput): Promise<ParseResult> {
  return createParser().parse(input);
}
