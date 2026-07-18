/**
 * Decorative mock of the review queue — pure CSS, no data fetching.
 * Sits beside the hero copy on desktop, below it on mobile.
 */
const ROWS = [
  { id: "txn-102394", amount: "$24.00", score: 8, band: "safe" },
  { id: "txn-102395", amount: "$1,890.20", score: 68, band: "elevated" },
  { id: "txn-102396", amount: "$7,712.43", score: 91, band: "risk" },
  { id: "txn-102397", amount: "$63.10", score: 12, band: "safe" },
  { id: "txn-102398", amount: "$402.77", score: 31, band: "safe" },
] as const;

const BAND_STYLES = {
  safe: { badge: "text-safe bg-safe/10 border-safe/40", label: "Safe", icon: "✓" },
  elevated: { badge: "text-elevated bg-elevated/10 border-elevated/40", label: "Elevated", icon: "▲" },
  risk: { badge: "text-risk bg-risk/10 border-risk/40", label: "High risk", icon: "⛔" },
} as const;

export default function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none select-none" aria-hidden>
      {/* glow blobs */}
      <div className="absolute -top-16 -right-10 h-72 w-72 rounded-full bg-brand-violet/30 blur-[100px]" />
      <div className="absolute -bottom-12 -left-10 h-64 w-64 rounded-full bg-brand-cyan/25 blur-[100px]" />

      <div className="relative animate-float rounded-2xl border border-white/10 bg-ink-raised/90 p-5 backdrop-blur glow-ring">
        <div className="flex items-center justify-between pb-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-risk/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-elevated/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-safe/80" />
          </div>
          <span className="text-xs text-white/40">live · scored-transactions</span>
        </div>
        <ul className="space-y-2">
          {ROWS.map((r) => {
            const band = BAND_STYLES[r.band];
            return (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2.5"
              >
                <span className="font-mono text-xs text-white/50">{r.id}</span>
                <span className="ml-auto text-sm font-medium tabular-nums">{r.amount}</span>
                <span className="w-8 text-right text-sm font-semibold tabular-nums text-white/80">
                  {r.score}
                </span>
                <span
                  className={`inline-flex w-24 items-center justify-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${band.badge}`}
                >
                  <span>{band.icon}</span> {band.label}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 flex items-center justify-between rounded-lg bg-gradient-to-r from-brand-violet/20 to-brand-fuchsia/15 px-3 py-2.5 text-xs">
          <span className="text-white/70">Scored in 23 ms · model isoforest-v2</span>
          <span className="font-medium text-brand-fuchsia">2 need review →</span>
        </div>
      </div>

      {/* floating score card */}
      <div className="absolute -right-4 -bottom-8 hidden sm:block rounded-xl border border-white/10 bg-ink-overlay/95 px-4 py-3 shadow-2xl backdrop-blur">
        <p className="text-[11px] uppercase tracking-wider text-white/40">Risk score</p>
        <p className="text-3xl font-semibold text-risk">91<span className="text-base text-white/30">/99</span></p>
        <p className="text-[11px] text-elevated">▲ 7 signals outside normal range</p>
      </div>
    </div>
  );
}
