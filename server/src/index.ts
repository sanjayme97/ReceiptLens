import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Load the repo-root .env regardless of where the server was launched from.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
loadEnv({ path: path.resolve(__dirname, "../../.env") });

import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import multer from "multer";

import { SaveReceiptInputSchema } from "./schema.js";
import {
  parseReceipt,
  listReceipts,
  getReceipt,
  createReceipt,
  updateReceipt,
  deleteReceipt,
} from "./service.js";
import { uploadDir } from "./storage.js";

const PORT = Number(process.env.PORT || 4000);

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.use("/uploads", express.static(uploadDir()));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "image/jpeg" || file.mimetype === "image/png") {
      cb(null, true);
    } else {
      cb(new Error("Only JPG or PNG images are accepted."));
    }
  },
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post(
  "/api/receipts/parse",
  upload.single("image"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No image uploaded." });
      }

      const result = await parseReceipt(req.file);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

app.get("/api/receipts", async (_req, res, next) => {
  try {
    const receipts = await listReceipts();
    res.json(receipts);
  } catch (err) {
    next(err);
  }
});

app.get("/api/receipts/:id", async (req, res, next) => {
  try {
    const receipt = await getReceipt(req.params.id);
    if (!receipt) return res.status(404).json({ error: "Not found" });
    res.json(receipt);
  } catch (err) {
    next(err);
  }
});

app.post("/api/receipts", async (req, res, next) => {
  try {
    const parsed = SaveReceiptInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Invalid receipt", details: parsed.error.flatten() });
    }
    const receipt = await createReceipt(parsed.data);
    res.status(201).json(receipt);
  } catch (err) {
    next(err);
  }
});

app.put("/api/receipts/:id", async (req, res, next) => {
  try {
    const parsed = SaveReceiptInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Invalid receipt", details: parsed.error.flatten() });
    }
    const receipt = await updateReceipt(req.params.id, parsed.data);
    if (!receipt) return res.status(404).json({ error: "Not found" });
    res.json(receipt);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/receipts/:id", async (req, res, next) => {
  try {
    const ok = await deleteReceipt(req.params.id);
    if (!ok) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[server] error:", err.message);
  res.status(500).json({ error: err.message || "Internal error" });
});

app.listen(PORT, () => {
  console.log(`[server] listening on http://localhost:${PORT}`);
});