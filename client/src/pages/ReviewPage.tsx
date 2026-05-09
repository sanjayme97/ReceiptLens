import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { calcMismatch } from "../utils";
import {
  createReceipt,
  getReceipt,
  updateReceipt,
} from "../api";
import type { ParseResponse, Receipt, ReceiptItem } from "../types";

interface Props {
  mode: "new" | "existing";
}

interface DraftItem {
  // local-only key for React; persisted item id (if any) lives in `serverId`
  key: string;
  serverId?: string;
  name: string;
  amountText: string;
  needsReview?: boolean;
}

interface Draft {
  merchant: string;
  date: string;
  subtotal: string;
  tax: string;
  discount: string;
  tip: string;
  total: string;
  items: DraftItem[];
  imagePath?: string;
  needsReview?: Receipt["needsReview"];
}

let keyCounter = 0;
function nextKey() {
  keyCounter += 1;
  return `k${keyCounter}`;
}

function sanitizeAmount(raw: string): string {
  return raw.replace(/[^0-9.]/g, "");
}

function toAmountText(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "";
  return String(n);
}

function parseAmount(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function fromParsed(resp: ParseResponse): Draft {
  return {
    merchant: resp.parsed.merchant ?? "",
    date: resp.parsed.date ?? "",
    subtotal: toAmountText(resp.parsed.subtotal),
    tax: toAmountText(resp.parsed.tax),
    discount: toAmountText(resp.parsed.discount),
    tip: toAmountText(resp.parsed.tip),
    total: toAmountText(resp.parsed.total),
    items: resp.parsed.items.map((it) => ({
      key: nextKey(),
      name: it.name,
      amountText: toAmountText(it.amount),
      needsReview: it.needsReview,
    })),
    imagePath: resp.imagePath ?? undefined,
    needsReview: resp.parsed.needsReview,
  };
}

function fromReceipt(r: Receipt): Draft {
  return {
    merchant: r.merchant,
    date: r.date ?? "",
    subtotal: toAmountText(r.subtotal),
    tax: toAmountText(r.tax),
    discount: toAmountText(r.discount),
    tip: toAmountText(r.tip),
    total: toAmountText(r.total),
    items: r.items.map((it) => ({
      key: nextKey(),
      serverId: it.id,
      name: it.name,
      amountText: toAmountText(it.amount),
      needsReview: it.needsReview,
    })),
    imagePath: r.imagePath,
    needsReview: r.needsReview,
  };
}

function toSavePayload(draft: Draft): Omit<
  Receipt,
  "id" | "createdAt" | "updatedAt"
> {
  const items: ReceiptItem[] = draft.items
    .filter((it) => it.name.trim() !== "" || it.amountText.trim() !== "")
    .map((it) => ({
      id: it.serverId,
      name: it.name.trim(),
      amount: parseAmount(it.amountText),
      needsReview: it.needsReview,
    }));
  return {
    merchant: draft.merchant.trim(),
    date: draft.date.trim() === "" ? null : draft.date.trim(),
    subtotal: parseAmount(draft.subtotal),
    tax: parseAmount(draft.tax),
    discount: parseAmount(draft.discount),
    tip: parseAmount(draft.tip),
    total: parseAmount(draft.total),
    items,
    imagePath: draft.imagePath,
    needsReview: draft.needsReview,
  };
}

function sumItems(draft: Draft): number {
  return draft.items.reduce((acc, it) => {
    const n = parseAmount(it.amountText);
    return acc + (n ?? 0);
  }, 0);
}

export default function ReviewPage({ mode }: Props) {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [retried, setRetried] = useState(false);
  const [zoom, setZoom] = useState(1);

  function zoomIn()  { setZoom((z) => Math.min(z + 0.25, 3)); }
  function zoomOut() { setZoom((z) => Math.max(z - 0.25, 0.5)); }

  // Load draft based on mode
  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoading(true);
      setError(null);
      try {
        if (mode === "new") {
          const state = location.state as ParseResponse | null;
          if (!state) {
            // user reloaded — no draft in memory, send them back
            navigate("/upload", { replace: true });
            return;
          }
          if (!cancelled) {
            setDraft(fromParsed(state));
            setRetried(state.retried);
          }
        } else if (id) {
          const r = await getReceipt(id);
          if (!cancelled) setDraft(fromReceipt(r));
        }
      } catch (e) {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [mode, id, location.state, navigate]);

  const totals = useMemo(() => {
    if (!draft) return null;
    const sum = sumItems(draft);
    const tax = parseAmount(draft.tax) ?? 0;
    const tip = parseAmount(draft.tip) ?? 0;
    const discount = parseAmount(draft.discount) ?? 0;
    const expected = sum + tax + tip - discount;
    const total = parseAmount(draft.total);
    const mismatch = calcMismatch(sum, tax, tip, discount, total, draft.items.length);
    return { sum, expected, total, mismatch, tax, tip, discount };
  }, [draft]);

  if (loading) return <div className="card">Loading…</div>;
  if (error)
    return (
      <div className="card error">
        <p>{error}</p>
        <button className="btn" onClick={() => navigate("/")}>
          Back to list
        </button>
      </div>
    );
  if (!draft) return null;

  function update(patch: Partial<Draft>) {
    setDraft((d) => {
      if (!d) return d;
      const flags = { ...(d.needsReview ?? {}) };
      if ("merchant" in patch) delete flags.merchant;
      if ("date" in patch) delete flags.date;
      if ("total" in patch) delete flags.total;
      const cleaned =
        Object.keys(flags).length === 0 ? undefined : flags;
      return { ...d, ...patch, needsReview: cleaned };
    });
  }

  function updateItem(key: string, patch: Partial<DraftItem>) {
    setDraft((d) =>
      d
        ? {
            ...d,
            items: d.items.map((it) => {
              if (it.key !== key) return it;
              const touchesValue = "name" in patch || "amountText" in patch;
              return {
                ...it,
                ...patch,
                needsReview:
                  touchesValue && it.needsReview ? false : it.needsReview,
              };
            }),
          }
        : d
    );
  }

  function addItem() {
    setDraft((d) =>
      d
        ? {
            ...d,
            items: [
              ...d.items,
              { key: nextKey(), name: "", amountText: "" },
            ],
          }
        : d
    );
  }

  function deleteItem(key: string) {
    setDraft((d) =>
      d ? { ...d, items: d.items.filter((it) => it.key !== key) } : d
    );
  }

  async function handleSave() {
    if (!draft) return;
    if (draft.merchant.trim() === "") {
      setError("Merchant is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = toSavePayload(draft);
      if (mode === "new") {
        await createReceipt(payload);
        navigate("/", { replace: true });
      } else if (id) {
        const updated = await updateReceipt(id, payload);
        setDraft(fromReceipt(updated));
        setToast("Updated.");
        setTimeout(() => setToast(null), 2000);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  const reviewFlags = draft.needsReview ?? {};

  return (
    <div className="review">
      <div className="review-header">
        <h2>{mode === "new" ? "Review extracted receipt" : "Edit receipt"}</h2>
        <div className="header-actions">
          <button className="btn" onClick={() => navigate("/")}>
            ← Back
          </button>
        </div>
      </div>

      {retried && mode === "new" && (
        <div className="banner warn">
          The model needed a retry to return valid data. Please double-check
          fields below.
        </div>
      )}

      {totals?.mismatch && (
        <div className="banner warn">
          Items {totals.sum.toFixed(2)}
          {totals.tax ? ` + tax ${totals.tax.toFixed(2)}` : ""}
          {totals.tip ? ` + tip ${totals.tip.toFixed(2)}` : ""}
          {totals.discount ? ` − discount ${totals.discount.toFixed(2)}` : ""}
          {" "}= {totals.expected.toFixed(2)}, but total is{" "}
          {totals.total?.toFixed(2)}. Please review before saving.
        </div>
      )}

      {(() => {
        const flaggedItems = draft.items.filter((it) => it.needsReview).length;
        const flaggedFields = (["merchant", "date", "total"] as const)
          .filter((f) => reviewFlags[f])
          .map((f) => f.charAt(0).toUpperCase() + f.slice(1));
        if (flaggedItems === 0 && flaggedFields.length === 0) return null;
        const parts: string[] = [];
        if (flaggedItems > 0)
          parts.push(flaggedItems === 1 ? "1 line item" : `${flaggedItems} line items`);
        if (flaggedFields.length > 0)
          parts.push(flaggedFields.join(", "));
        return (
          <div className="banner warn">
            {parts.join(" · ")} need{parts.length === 1 && flaggedItems === 1 ? "s" : ""} review. Check highlighted fields before saving.
          </div>
        );
      })()}

      <div className="review-grid">
        <div className="review-image">
          {draft.imagePath ? (
            <>
              <div className="zoom-controls">
                <button className="btn" onClick={zoomOut} disabled={zoom <= 0.5}>−</button>
                <span className="muted">{Math.round(zoom * 100)}%</span>
                <button className="btn" onClick={zoomIn}  disabled={zoom >= 3}>+</button>
              </div>
              <div className="zoom-viewport">
                <img
                  src={draft.imagePath}
                  alt="receipt"
                  style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
                />
              </div>
            </>
          ) : (
            <div className="muted">No image attached.</div>
          )}
        </div>

        <div className="review-form">
          <div className="field">
            <label>
              Merchant
              {reviewFlags.merchant && (
                <span className="flag">needs review</span>
              )}
            </label>
            <input
              className={reviewFlags.merchant ? "input-review" : undefined}
              value={draft.merchant}
              onChange={(e) => update({ merchant: e.target.value })}
              placeholder="e.g. Trader Joe's"
            />
          </div>

          <div className="field">
            <label>
              Date
              {reviewFlags.date && <span className="flag">needs review</span>}
            </label>
            <input
              className={reviewFlags.date ? "input-review" : undefined}
              value={draft.date}
              onChange={(e) => update({ date: e.target.value })}
              placeholder="YYYY-MM-DD"
            />
          </div>

          <div className="field">
            <div className="row-between">
              <label>Line items</label>
              <button className="btn btn-link" onClick={addItem}>
                + Add row
              </button>
            </div>
            <table className="items">
              <thead>
                <tr>
                  <th>Name</th>
                  <th className="num">Amount</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {draft.items.length === 0 && (
                  <tr>
                    <td colSpan={3} className="muted center">
                      No line items. Click "Add row" to add one.
                    </td>
                  </tr>
                )}
                {draft.items.map((it) => (
                  <tr key={it.key} className={it.needsReview ? "needs-review" : ""}>
                    <td>
                      <input
                        value={it.name}
                        onChange={(e) =>
                          updateItem(it.key, { name: e.target.value })
                        }
                        placeholder="Item name"
                      />
                    </td>
                    <td className="num">
                      <input
                        className="num-input"
                        value={it.amountText}
                        onChange={(e) =>
                          updateItem(it.key, { amountText: sanitizeAmount(e.target.value) })
                        }
                        placeholder="0.00"
                        inputMode="decimal"
                      />
                    </td>
                    <td>
                      <button
                        className="btn btn-link danger"
                        onClick={() => deleteItem(it.key)}
                        title="Delete row"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="muted">Sum of items</td>
                  <td className="num muted">
                    {totals ? totals.sum.toFixed(2) : "-"}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="adjustments">
            <div className="field">
              <label>Subtotal</label>
              <input
                className="num-input"
                value={draft.subtotal}
                onChange={(e) => update({ subtotal: sanitizeAmount(e.target.value) })}
                placeholder="optional"
                inputMode="decimal"
              />
            </div>
            <div className="field">
              <label>Tax</label>
              <input
                className="num-input"
                value={draft.tax}
                onChange={(e) => update({ tax: sanitizeAmount(e.target.value) })}
                placeholder="optional"
                inputMode="decimal"
              />
            </div>
            <div className="field">
              <label>Discount</label>
              <input
                className="num-input"
                value={draft.discount}
                onChange={(e) => update({ discount: sanitizeAmount(e.target.value) })}
                placeholder="positive number"
                inputMode="decimal"
              />
            </div>
            <div className="field">
              <label>Tip</label>
              <input
                className="num-input"
                value={draft.tip}
                onChange={(e) => update({ tip: sanitizeAmount(e.target.value) })}
                placeholder="optional"
                inputMode="decimal"
              />
            </div>
          </div>

          <div className="field">
            <label>
              Total
              {reviewFlags.total && <span className="flag">needs review</span>}
            </label>
            <input
              className={`num-input${reviewFlags.total ? " input-review" : ""}`}
              value={draft.total}
              onChange={(e) => update({ total: sanitizeAmount(e.target.value) })}
              placeholder="0.00"
              inputMode="decimal"
            />
          </div>

          {error && <div className="card error inline">{error}</div>}

          <div className="actions">
            <button
              className="btn btn-primary"
              onClick={handleSave}
              disabled={saving}
            >
              {saving
                ? "Saving…"
                : mode === "new"
                ? "Save"
                : "Update"}
            </button>
            {toast && <span className="toast">{toast}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
