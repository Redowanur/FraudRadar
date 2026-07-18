"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import CategoryBadge from "@/components/CategoryBadge";
import ReviewButtons from "@/components/ReviewButtons";
import ScoreMeter from "@/components/ScoreMeter";
import { api } from "@/lib/api";
import type { TransactionDetail, TransactionRow } from "@/lib/types";
import { STATUS_META } from "@/lib/types";

const SCORE_COLOR = {
  safe: "text-safe",
  elevated_risk: "text-elevated",
  high_risk: "text-risk",
} as const;

export default function TransactionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [txn, setTxn] = useState<TransactionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<TransactionDetail>(`/transactions/${id}`)
      .then(setTxn)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, [id]);

  const onReviewed = useCallback((row: TransactionRow) => {
    setTxn((t) => (t ? { ...t, ...row } : t));
  }, []);

  if (error) {
    return (
      <div className="py-20 text-center">
        <p className="text-risk">{error}</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm text-brand-cyan hover:underline">
          ← Back to queue
        </Link>
      </div>
    );
  }
  if (!txn) {
    return <p className="py-20 text-center text-white/40 animate-pulse">Loading transaction…</p>;
  }

  const maxZ = Math.max(...txn.signals.map((s) => Math.abs(s.z_score)), 1);

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/dashboard" className="text-sm text-brand-cyan hover:underline">
        ← Back to queue
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-mono text-xl font-semibold sm:text-2xl">{txn.id}</h1>
          <p className="mt-1 text-sm text-white/50">
            Scored {new Date(txn.scored_at).toLocaleString()} · model {txn.model_version}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CategoryBadge category={txn.category} />
          <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-white/60">
            {STATUS_META[txn.status].icon} {STATUS_META[txn.status].label}
          </span>
        </div>
      </div>

      {/* score + decision */}
      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-white/10 bg-ink-raised p-6 lg:col-span-3">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/40">Risk score</p>
              <p className={`mt-1 text-6xl font-semibold ${SCORE_COLOR[txn.category]}`}>
                {txn.risk_score}
                <span className="text-2xl text-white/25">/99</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-wider text-white/40">Amount</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">
                ${txn.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
          <p className="mt-2 text-sm text-white/50">
            More anomalous than {txn.percentile.toFixed(2)}% of legitimate traffic.
          </p>
          <div className="mt-5">
            <ScoreMeter score={txn.risk_score} />
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-ink-raised p-6 lg:col-span-2">
          <div>
            <p className="text-xs uppercase tracking-wider text-white/40">Why it was flagged</p>
            <p className="mt-2 leading-relaxed text-white/80">
              {txn.reason ?? "Not flagged — well within the normal profile."}
            </p>
            {txn.rule_hits.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {txn.rule_hits.map((r) => (
                  <li key={r} className="flex items-start gap-2 text-xs text-elevated">
                    <span aria-hidden>⚡</span>
                    <span>Rule fired: {r}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-6">
            {txn.status === "pending_review" ? (
              <>
                <p className="mb-2.5 text-xs text-white/40">Your call, reviewer:</p>
                <ReviewButtons txnId={txn.id} size="lg" onReviewed={onReviewed} />
              </>
            ) : (
              <p className="text-xs text-white/40">
                {txn.review_action
                  ? `Manually ${txn.review_action === "approve" ? "approved" : "blocked"}${
                      txn.reviewed_by_name ? ` by ${txn.reviewed_by_name}` : ""
                    }${txn.reviewed_at ? ` · ${new Date(txn.reviewed_at).toLocaleString()}` : ""}`
                  : txn.status === "blocked"
                    ? "Blocked automatically — score at or above 75."
                    : "Approved automatically — score below 65."}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* score breakdown */}
      <div className="mt-4 rounded-2xl border border-white/10 bg-ink-raised p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Score breakdown — top signals</h2>
          <p className="text-xs text-white/35">
            Deviation from normal traffic, in standard deviations
          </p>
        </div>
        <ul className="mt-5 space-y-3">
          {txn.signals.map((s) => {
            const width = (Math.abs(s.z_score) / maxZ) * 100;
            return (
              <li
                key={s.feature}
                className="grid grid-cols-[minmax(120px,180px)_1fr_auto] items-center gap-3"
                title={`${s.feature} = ${s.value}`}
              >
                <span className="truncate text-sm text-white/70">
                  {s.label}
                  {s.source === "rule" && <span className="ml-1.5 text-[10px] text-elevated">⚡ rule</span>}
                </span>
                <span className="relative h-4 rounded bg-white/[0.04]">
                  <span
                    className="absolute inset-y-0 left-0 rounded bg-brand-blue"
                    style={{ width: `${Math.max(width, 2)}%` }}
                  />
                </span>
                <span className="w-16 text-right text-sm font-medium tabular-nums text-white/80">
                  {s.z_score > 0 ? "+" : ""}
                  {s.z_score.toFixed(1)}σ
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-5 text-[11px] leading-relaxed text-white/30">
          Signal names are illustrative — the underlying dataset anonymizes features via PCA
          (V1–V28). Magnitudes are real measurements against legitimate-traffic statistics.
        </p>
      </div>

      {/* metadata */}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-ink-raised px-4 py-3.5">
          <p className="text-xs text-white/40">Decision path</p>
          <p className="mt-1 text-sm text-white/75">
            {txn.rule_hits.length > 0 ? "Rules + ML model" : "ML model"}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-ink-raised px-4 py-3.5">
          <p className="text-xs text-white/40">Percentile vs. normal</p>
          <p className="mt-1 text-sm tabular-nums text-white/75">{txn.percentile.toFixed(3)}%</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-ink-raised px-4 py-3.5">
          <p className="text-xs text-white/40">Ground truth (demo)</p>
          <p className="mt-1 text-sm text-white/75">
            {txn.actual_label === null ? "unknown" : txn.actual_label === 1 ? "⛔ Confirmed fraud" : "✓ Legitimate"}
          </p>
        </div>
      </div>
    </div>
  );
}
