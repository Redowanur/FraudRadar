/**
 * Linear 0–99 risk meter with the two decision cutoffs (65 review, 75 block)
 * marked. Band colors are the status palette; the needle marks this
 * transaction's score.
 */
export default function ScoreMeter({ score }: { score: number }) {
  const pct = (Math.min(score, 99) / 99) * 100;
  return (
    <div>
      <div className="relative h-3 w-full rounded-full overflow-hidden flex">
        <div className="h-full bg-safe/60" style={{ width: `${(65 / 99) * 100}%` }} />
        <div className="h-full bg-elevated/70" style={{ width: `${(10 / 99) * 100}%` }} />
        <div className="h-full bg-risk/70 flex-1" />
        {/* needle */}
        <div
          className="absolute top-[-3px] h-[18px] w-[3px] rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
          style={{ left: `calc(${pct}% - 1.5px)` }}
          aria-hidden
        />
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] text-white/50 select-none">
        <span className="absolute left-0">0</span>
        <span className="absolute" style={{ left: `${(65 / 99) * 100}%`, transform: "translateX(-50%)" }}>
          65
        </span>
        <span className="absolute" style={{ left: `${(75 / 99) * 100}%`, transform: "translateX(-50%)" }}>
          75
        </span>
        <span className="absolute right-0">99</span>
      </div>
    </div>
  );
}
