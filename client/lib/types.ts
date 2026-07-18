export type Category = "safe" | "elevated_risk" | "high_risk";
export type Status = "approved" | "pending_review" | "blocked";

export interface User {
  id: number;
  email: string;
  name: string;
  avatar_url: string | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface TransactionRow {
  id: string;
  amount: number;
  risk_score: number;
  category: Category;
  status: Status;
  reason: string | null;
  scored_at: string;
  reviewed_by_name: string | null;
  review_action: "approve" | "block" | null;
}

export interface Signal {
  feature: string;
  label: string;
  z_score: number;
  value: number;
  source: "model" | "rule";
}

export interface TransactionDetail extends TransactionRow {
  percentile: number;
  model_version: string;
  signals: Signal[];
  rule_hits: string[];
  actual_label: number | null;
  reviewed_at: string | null;
}

export interface QueueResponse {
  transactions: TransactionRow[];
  counts: Record<Category, number>;
  pending_review: number;
}

export interface Stats {
  total: number;
  categories: Record<Category, number>;
  statuses: Record<Status, number>;
  flag_rate: number;
  scored_last_hour: number;
}

export const CATEGORY_META: Record<
  Category,
  { label: string; icon: string; color: string }
> = {
  safe: { label: "Safe", icon: "✓", color: "safe" },
  elevated_risk: { label: "Elevated risk", icon: "▲", color: "elevated" },
  high_risk: { label: "High risk", icon: "⛔", color: "risk" },
};

export const STATUS_META: Record<Status, { label: string; icon: string }> = {
  approved: { label: "Approved", icon: "✓" },
  pending_review: { label: "Needs review", icon: "◷" },
  blocked: { label: "Blocked", icon: "⛔" },
};
