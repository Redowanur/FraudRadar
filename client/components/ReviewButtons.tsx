"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { TransactionRow } from "@/lib/types";

export default function ReviewButtons({
  txnId,
  size = "sm",
  onReviewed,
}: {
  txnId: string;
  size?: "sm" | "lg";
  onReviewed: (row: TransactionRow) => void;
}) {
  const [busy, setBusy] = useState<"approve" | "block" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(action: "approve" | "block") {
    setBusy(action);
    setError(null);
    try {
      const row = await api<TransactionRow>(`/transactions/${txnId}/review`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      onReviewed(row);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Review failed");
      setBusy(null);
    }
  }

  const base =
    size === "lg"
      ? "rounded-xl px-6 py-2.5 text-sm font-medium"
      : "rounded-full px-3.5 py-1.5 text-xs font-medium";

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span className="inline-flex gap-2">
        <button
          onClick={() => act("approve")}
          disabled={busy !== null}
          className={`${base} border border-safe/40 bg-safe/10 text-safe hover:bg-safe/20 transition-colors disabled:opacity-50`}
        >
          {busy === "approve" ? "…" : "✓ Approve"}
        </button>
        <button
          onClick={() => act("block")}
          disabled={busy !== null}
          className={`${base} border border-risk/40 bg-risk/10 text-risk hover:bg-risk/20 transition-colors disabled:opacity-50`}
        >
          {busy === "block" ? "…" : "⛔ Block"}
        </button>
      </span>
      {error && <span className="text-[11px] text-risk">{error}</span>}
    </span>
  );
}
