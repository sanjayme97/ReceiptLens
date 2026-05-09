import { z } from "zod";

export const ParsedItemSchema = z.object({
  name: z.string(),
  amount: z.number().nullable(),
  needsReview: z.boolean().optional(),
});

export const ParsedReceiptSchema = z.object({
  merchant: z.string().nullable(),
  date: z.string().nullable(),
  items: z.array(ParsedItemSchema),
  subtotal: z.number().nullable().optional(),
  tax: z.number().nullable().optional(),
  discount: z.number().nullable().optional(),
  tip: z.number().nullable().optional(),
  total: z.number().nullable(),
  needsReview: z
    .object({
      merchant: z.boolean().optional(),
      date: z.boolean().optional(),
      total: z.boolean().optional(),
    })
    .optional(),
});

export type ParsedReceipt = z.infer<typeof ParsedReceiptSchema>;

export const ReceiptItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  amount: z.number().nullable(),
  needsReview: z.boolean().optional(),
});

export const ReceiptSchema = z.object({
  id: z.string(),
  merchant: z.string(),
  date: z.string().nullable(),
  items: z.array(ReceiptItemSchema),
  subtotal: z.number().nullable().optional(),
  tax: z.number().nullable().optional(),
  discount: z.number().nullable().optional(),
  tip: z.number().nullable().optional(),
  total: z.number().nullable(),
  imagePath: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  needsReview: z
    .object({
      merchant: z.boolean().optional(),
      date: z.boolean().optional(),
      total: z.boolean().optional(),
    })
    .optional(),
});

export type Receipt = z.infer<typeof ReceiptSchema>;

export const SaveReceiptInputSchema = ReceiptSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  items: z.array(
    ReceiptItemSchema.extend({
      id: z.string().optional(),
    })
  ),
});

export type SaveReceiptInput = z.infer<typeof SaveReceiptInputSchema>;
