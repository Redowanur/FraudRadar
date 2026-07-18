"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import CategoryBadge from "@/components/CategoryBadge";
import ReviewButtons from "@/components/ReviewButtons";
import { api } from "@/lib/api";
import type { Category, QueueResponse, Stats, TransactionRow } from "@/lib/types";
import { STATUS_META } from "@/lib/types";

const POLL_MS = 4000;

type Filter = "all" | Category;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "safe", label: "✓ Safe" },
  { key: "elevated_risk", label: "▲ Elevated risk" },
  { key: "high_risk", label: "⛔ High risk" },
];

const ROW_TINT: Record<Category, string> = {
  safe: "border-l-safe/70 hover:bg-safe/[0.04]",
  elevated_risk: "border-l-elevated bg-elevated/[0.045] hover:bg-elevated/[0.08]",
  high_risk: "border-l-risk bg-risk/[0.05] hover:bg-risk/[0.09]",
};

const SCORE_COLOR: Record<Category, string> = {
  safe: "text-safe",
  elevated_risk: "text-elevated",
  high_risk: "text-risk",
};

function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.floor(s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export default function DashboardPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [queue, setQueue] = useState<QueueResponse | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (f: Filter) => {
    try {
      const params = f === "all" ? "" : `?category=${f}`;
      const [q, s] = await Promise.all([
        api<QueueResponse>(`/transactions${params}`),
        api<Stats>("/stats"),
      ]);
      setQueue(q);
      setStats(s);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load queue");
    }
  }, []);

  useEffect(() => {
    load(filter);
    const t = setInterval(() => load(filter), POLL_MS);
    return () => clearInterval(t);
  }, [filter, load]);

  const patchRow = useCallback((row: TransactionRow) => {
    setQueue((q) =>
      q
        ? {
            ...q,
            pending_review: Math.max(0, q.pending_review - 1),
            transactions: q.transactions.map((t) => (t.id === row.id ? row : t)),
          }
        : q,
    );
  }, []);

  const tiles = stats
    ? [
        { label: "Payments scored", value: stats.total.toLocaleString(), accent: "" },
        { label: "✓ Safe", value: stats.categories.safe.toLocaleString(), accent: "text-safe" },
        {
          label: "▲ Elevated risk",
          value: stats.categories.elevated_risk.toLocaleString(),
          accent: "text-elevated",
        },
        {
          label: "⛔ High risk",
          value: stats.categories.high_risk.toLocaleString(),
          accent: "text-risk",
        },
        {
          label: "Awaiting review",
          value: (queue?.pending_review ?? 0).toLocaleString(),
          accent: "text-brand-fuchsia",
        },
      ]
    : [];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Review queue</h1>
          <p className="mt-1 text-sm text-white/50">
            Live feed from the scoring pipeline — refreshes every {POLL_MS / 1000}s.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/60">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-cyan" />
          live
        </span>
      </div>

      {/* stat tiles */}
      {stats && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-xl border border-white/10 bg-ink-raised px-4 py-3.5">
              <p className={`text-2xl font-semibold ${t.accent}`}>{t.value}</p>
              <p className="mt-0.5 text-xs text-white/45">{t.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* filter tabs */}
      <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Filter by risk category">
        {FILTERS.map((f) => {
          const count =
            f.key === "all"
              ? queue
                ? Object.values(queue.counts).reduce((a, b) => a + b, 0)
                : null
              : (queue?.counts[f.key] ?? null);
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-gradient-to-r from-brand-violet to-brand-fuchsia text-white"
                  : "border border-white/10 text-white/60 hover:bg-white/5"
              }`}
            >
              {f.label}
              {count !== null && (
                <span className={`ml-1.5 text-xs ${active ? "text-white/80" : "text-white/35"}`}>
                  {count.toLocaleString()}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <p className="mt-6 rounded-lg border border-risk/40 bg-risk/10 px-4 py-3 text-sm text-risk" role="alert">
          {error}
        </p>
      )}

      {/* queue */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-ink-raised">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wider text-white/40">
              <th className="px-4 py-3 font-medium">Payment</th>
              <th className="px-4 py-3 font-medium text-right">Amount</th>
              <th className="px-4 py-3 font-medium text-right">Risk score</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Reason</th>
              <th className="px-4 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {queue?.transactions.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-16 text-center text-white/40">
                  No transactions yet — start the Kafka producer to stream payments in.
                </td>
              </tr>
            )}
            {queue?.transactions.map((t) => (
              <tr
                key={t.id}
                className={`border-b border-white/5 border-l-2 last:border-b-0 transition-colors ${ROW_TINT[t.category]}`}
              >
                <td className="px-4 py-3">
                  <span className="font-mono text-xs text-white/60">{t.id}</span>
                  <span className="block text-[11px] text-white/30">{timeAgo(t.scored_at)}</span>
                </td>
                <td className="px-4 py-3 text-right font-medium tabular-nums">
                  ${t.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
                <td className={`px-4 py-3 text-right text-base font-semibold tabular-nums ${SCORE_COLOR[t.category]}`}>
                  {t.risk_score}
                </td>
                <td className="px-4 py-3">
                  <CategoryBadge category={t.category} />
                  <span className="mt-1 block text-[11px] text-white/35">
                    {STATUS_META[t.status].icon} {STATUS_META[t.status].label}
                    {t.reviewed_by_name ? ` · ${t.reviewed_by_name}` : ""}
                  </span>
                </td>
                <td className="max-w-[280px] px-4 py-3 text-xs leading-snug text-white/60">
                  {t.reason ?? <span className="text-white/25">—</span>}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {t.category !== "safe" && (
                    <span className="inline-flex flex-col items-end gap-1.5">
                      {t.status === "pending_review" && (
                        <ReviewButtons txnId={t.id} onReviewed={patchRow} />
                      )}
                      <Link
                        href={`/dashboard/transactions/${t.id}`}
                        className="text-xs font-medium text-brand-cyan hover:underline"
                      >
                        Full picture →
                      </Link>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
