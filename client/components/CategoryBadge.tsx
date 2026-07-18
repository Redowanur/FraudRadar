import type { Category } from "@/lib/types";
import { CATEGORY_META } from "@/lib/types";

const STYLES: Record<Category, string> = {
  safe: "text-safe border-safe/40 bg-safe/10",
  elevated_risk: "text-elevated border-elevated/40 bg-elevated/10",
  high_risk: "text-risk border-risk/40 bg-risk/10",
};

export default function CategoryBadge({
  category,
  className = "",
}: {
  category: Category;
  className?: string;
}) {
  const meta = CATEGORY_META[category];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STYLES[category]} ${className}`}
    >
      <span aria-hidden>{meta.icon}</span>
      {meta.label}
    </span>
  );
}
