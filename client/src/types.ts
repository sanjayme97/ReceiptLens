export interface ReceiptItem {
  id?: string;
  name: string;
  amount: number | null;
  needsReview?: boolean;
}

export interface Receipt {
  id: string;
  merchant: string;
  date: string | null;
  items: ReceiptItem[];
  subtotal?: number | null;
  tax?: number | null;
  discount?: number | null;
  tip?: number | null;
  total: number | null;
  imagePath?: string;
  createdAt: string;
  updatedAt: string;
  needsReview?: {
    merchant?: boolean;
    date?: boolean;
    total?: boolean;
  };
}

export interface ParsedReceipt {
  merchant: string | null;
  date: string | null;
  items: { name: string; amount: number | null; needsReview?: boolean }[];
  subtotal?: number | null;
  tax?: number | null;
  discount?: number | null;
  tip?: number | null;
  total: number | null;
  needsReview?: {
    merchant?: boolean;
    date?: boolean;
    total?: boolean;
  };
}

export interface ParseResponse {
  parsed: ParsedReceipt;
  imagePath: string | null;
  retried: boolean;
}
