import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { deleteReceipt, listReceipts } from "../api";
import type { Receipt } from "../types";
import { calcMismatch } from "../utils";

function formatMoney(n: number | null): string {
  if (n === null || Number.isNaN(n)) return "-";
  return n.toFixed(2);
}

function needsAttention(r: Receipt): boolean {
  const flags = r.needsReview ?? {};
  if (flags.merchant || flags.date || flags.total) return true;
  if (r.items.some((it) => it.needsReview)) return true;
  const sum = r.items.reduce((acc, it) => acc + (it.amount ?? 0), 0);
  return calcMismatch(sum, r.tax ?? 0, r.tip ?? 0, r.discount ?? 0, r.total, r.items.length);
}

export default function HomePage() {
  const [receipts, setReceipts] = useState<Receipt[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  async function load() {
    try {
      setError(null);
      const list = await listReceipts();
      setReceipts(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(id: string) {
    if (!confirm("Delete this receipt? This cannot be undone.")) return;
    try {
      await deleteReceipt(id);
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to delete");
    }
  }

  if (error) {
    return (
      <div className="card error">
        <p>{error}</p>
        <button className="btn" onClick={load}>
          Retry
        </button>
      </div>
    );
  }

  if (!receipts) return <div className="card">Loading…</div>;

  if (receipts.length === 0) {
    return (
      <div className="empty">
        <p>No receipts yet. Upload your first.</p>
        <button className="btn btn-primary" onClick={() => navigate("/upload")}>
          Upload a receipt
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2>Saved receipts</h2>
      <table className="table">
        <thead>
          <tr>
            <th>Merchant</th>
            <th>Date</th>
            <th className="num">Total</th>
            <th>Saved</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {receipts.map((r) => (
            <tr key={r.id}>
              <td>
                <Link to={`/review/${r.id}`}>{r.merchant || "(no merchant)"}</Link>
                {needsAttention(r) && <span className="flag" style={{ marginLeft: "0.5rem" }}>review</span>}
              </td>
              <td>{r.date ?? "-"}</td>
              <td className="num">{formatMoney(r.total)}</td>
              <td title={r.updatedAt}>
                {new Date(r.updatedAt).toLocaleString()}
              </td>
              <td>
                <button
                  className="btn btn-link danger"
                  onClick={() => handleDelete(r.id)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
