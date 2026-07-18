import Link from "next/link";

export default function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 group">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-cyan via-brand-violet to-brand-fuchsia glow-ring">
        {/* radar sweep glyph */}
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="5" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.5" />
          <path d="M12 12 L19 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        </svg>
      </span>
      <span className="text-lg font-semibold tracking-tight">
        Fraud<span className="text-gradient">Radar</span>
      </span>
    </Link>
  );
}
