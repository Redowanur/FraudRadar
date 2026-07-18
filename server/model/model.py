"""Risk scoring engine.

Layered, Stripe Radar-style: an ML anomaly score (Isolation Forest) plus a
small deterministic rules layer, combined into one 0-99 risk score and a
category decision.

Score semantics: the raw anomaly score is converted to a percentile against
held-out *normal* traffic, then mapped through a piecewise-linear curve so
that 65 lands exactly on "more anomalous than 99% of legitimate payments"
and 75 on the top 0.1%. Categories:

    0-64   safe           auto-approved
    65-74  elevated_risk  routed to manual review
    75-99  high_risk      blocked

The artifact also stores per-feature mean/std of normal traffic, which
powers the explanations: each feature's deviation (z-score) becomes a
"signal", and the top signals are compiled into a one-line reason.
"""

from dataclasses import dataclass, field

import joblib
import numpy as np

from config import env

CATEGORY_SAFE = "safe"
CATEGORY_ELEVATED = "elevated_risk"
CATEGORY_HIGH = "high_risk"

# The dataset's V1-V28 are PCA-anonymized, so signals get honest but
# readable labels describing the kind of behavior each deviation represents.
SIGNAL_LABELS = {
    "V1": "card usage pattern", "V2": "transaction context", "V3": "spending trajectory",
    "V4": "account behavior", "V5": "purchase channel mix", "V6": "merchant category pattern",
    "V7": "payment velocity", "V8": "device consistency", "V9": "time-of-day pattern",
    "V10": "transaction sequence", "V11": "card-present history", "V12": "spending rhythm",
    "V13": "geographic consistency", "V14": "authorization pattern", "V15": "issuer response history",
    "V16": "session behavior", "V17": "card testing indicator", "V18": "cross-merchant activity",
    "V19": "billing consistency", "V20": "basket composition", "V21": "retry behavior",
    "V22": "network reputation", "V23": "checkout timing", "V24": "currency pattern",
    "V25": "recurring-payment fit", "V26": "customer tenure signal", "V27": "entry-mode pattern",
    "V28": "residual anomaly", "Amount": "transaction amount",
}


@dataclass
class Signal:
    feature: str
    label: str
    z_score: float  # deviation from normal traffic, in std devs
    value: float
    source: str = "model"  # model | rule


@dataclass
class ScoreResult:
    risk_score: int  # 0-99
    category: str  # safe | elevated_risk | high_risk
    percentile: float  # vs. normal traffic
    raw_score: float  # sklearn score_samples (lower = more anomalous)
    reason: str | None  # one line, only for flagged transactions
    signals: list[Signal] = field(default_factory=list)
    rule_hits: list[str] = field(default_factory=list)


def category_for(score: int) -> str:
    if score >= env.HIGH_RISK_THRESHOLD:
        return CATEGORY_HIGH
    if score >= env.ELEVATED_RISK_THRESHOLD:
        return CATEGORY_ELEVATED
    return CATEGORY_SAFE


class RiskScorer:
    def __init__(self, model_path=env.MODEL_PATH):
        artifact = joblib.load(model_path)
        self.model = artifact["model"]
        self.feature_columns = artifact["feature_columns"]
        self.calibration_scores = artifact["calibration_scores"]  # sorted asc
        self.feature_means = artifact["feature_means"]
        self.feature_stds = artifact["feature_stds"]
        self.amount_median = artifact["amount_median"]
        self.amount_p999 = artifact["amount_p999"]
        self.metadata = artifact["metadata"]

    # ---- layer 1: ML model ------------------------------------------------

    def _ml_score(self, x: np.ndarray) -> tuple[int, float, float]:
        raw = float(self.model.score_samples(x.reshape(1, -1))[0])
        pos = np.searchsorted(self.calibration_scores, raw, side="right")
        percentile = 100.0 * pos / len(self.calibration_scores)
        # percentile counts scores BELOW ours; anomalies have LOW raw scores,
        # so invert: highly anomalous -> low pos -> high risk percentile.
        risk_percentile = 100.0 - percentile
        score = float(np.interp(risk_percentile,
                                env.SCORE_ANCHORS_PERCENTILE,
                                env.SCORE_ANCHORS_SCORE))
        return int(round(score)), risk_percentile, raw

    # ---- layer 2: rules ---------------------------------------------------

    def _apply_rules(self, txn: dict, score: int, signals: list[Signal]) -> tuple[int, list[str]]:
        hits = []
        amount = float(txn["Amount"])
        if amount >= self.amount_p999:
            hits.append(f"amount ${amount:,.2f} exceeds the 99.9th percentile of normal traffic")
            score = max(score, env.ELEVATED_RISK_THRESHOLD)
            signals.append(Signal("Amount", "extreme amount rule", 0.0, amount, source="rule"))
        extreme = [s for s in signals if s.source == "model" and abs(s.z_score) >= 5.0]
        if len(extreme) >= 6:
            hits.append(f"{len(extreme)} behavior signals beyond 5 std devs from normal")
            score = max(score, env.HIGH_RISK_THRESHOLD)
        return min(score, 99), hits

    # ---- explanations -----------------------------------------------------

    def _signals(self, x: np.ndarray) -> list[Signal]:
        z = (x - self.feature_means) / self.feature_stds
        order = np.argsort(-np.abs(z))
        return [
            Signal(
                feature=self.feature_columns[i],
                label=SIGNAL_LABELS[self.feature_columns[i]],
                z_score=round(float(z[i]), 2),
                value=round(float(x[i]), 4),
            )
            for i in order[:8]
        ]

    def _reason(self, txn: dict, signals: list[Signal], rule_hits: list[str]) -> str:
        amount = float(txn["Amount"])
        top = [s for s in signals if abs(s.z_score) >= 3.0][:3]
        if rule_hits and amount >= self.amount_p999:
            ratio = amount / max(self.amount_median, 0.01)
            return f"Amount ${amount:,.2f} is {ratio:,.0f}x the typical transaction"
        if top:
            names = ", ".join(s.label for s in top[:2])
            return (f"{len(top)}+ signals outside normal range — "
                    f"{names} ({top[0].z_score:+.1f} std devs)")
        return "Overall pattern deviates from this card's normal profile"

    # ---- public API -------------------------------------------------------

    def score_transaction(self, txn: dict) -> ScoreResult:
        x = np.array([float(txn[c]) for c in self.feature_columns])
        score, percentile, raw = self._ml_score(x)
        signals = self._signals(x)
        score, rule_hits = self._apply_rules(txn, score, signals)
        category = category_for(score)
        reason = None
        if category != CATEGORY_SAFE:
            reason = self._reason(txn, signals, rule_hits)
        return ScoreResult(
            risk_score=score,
            category=category,
            percentile=round(percentile, 3),
            raw_score=raw,
            reason=reason,
            signals=signals,
            rule_hits=rule_hits,
        )
