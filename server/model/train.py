"""Train the Isolation Forest on legitimate transactions only.

Split strategy: 80% of normal transactions train the model; the remaining
20% of normals plus ALL frauds form the validation set. The normals in
validation double as the calibration reference that turns raw anomaly
scores into 0-99 risk scores, and the labels let us report real
precision/recall despite the model itself being unsupervised.

Run from server/:  python -m model.train
"""

import datetime
import json
import sys

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import average_precision_score, roc_auc_score

from config import env

RANDOM_SEED = 42


def evaluate(scores: np.ndarray, y: np.ndarray, threshold: int) -> dict:
    flagged = scores >= threshold
    tp = int(np.sum(flagged & (y == 1)))
    fp = int(np.sum(flagged & (y == 0)))
    fn = int(np.sum(~flagged & (y == 1)))
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    return {
        "threshold": threshold,
        "flagged": int(flagged.sum()),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
    }


def main() -> None:
    print(f"Loading {env.DATASET_PATH} ...")
    df = pd.read_csv(env.DATASET_PATH)
    X = df[env.FEATURE_COLUMNS].to_numpy()
    y = df["Class"].to_numpy()

    rng = np.random.default_rng(RANDOM_SEED)
    normal_idx = np.flatnonzero(y == 0)
    fraud_idx = np.flatnonzero(y == 1)
    rng.shuffle(normal_idx)
    n_train = int(0.8 * len(normal_idx))
    train_idx = normal_idx[:n_train]
    val_idx = np.concatenate([normal_idx[n_train:], fraud_idx])

    print(f"Training on {len(train_idx):,} normal transactions "
          f"(validation: {len(val_idx) - len(fraud_idx):,} normal + {len(fraud_idx)} fraud)")

    model = IsolationForest(
        n_estimators=300,
        max_samples=1024,
        random_state=RANDOM_SEED,
        n_jobs=-1,
    )
    X_train = X[train_idx]
    model.fit(X_train)

    val_scores = model.score_samples(X[val_idx])
    y_val = y[val_idx]

    # Calibration reference: anomaly scores of held-out NORMAL transactions.
    calibration = np.sort(val_scores[y_val == 0])

    positions = np.searchsorted(calibration, val_scores, side="right")
    risk_percentile = 100.0 * (1.0 - positions / len(calibration))
    risk = np.rint(np.interp(risk_percentile,
                             env.SCORE_ANCHORS_PERCENTILE,
                             env.SCORE_ANCHORS_SCORE)).astype(int)

    amounts = X_train[:, env.FEATURE_COLUMNS.index("Amount")]
    metrics = {
        "roc_auc": round(float(roc_auc_score(y_val, -val_scores)), 4),
        "average_precision": round(float(average_precision_score(y_val, -val_scores)), 4),
        "elevated_risk_band": evaluate(risk, y_val, env.ELEVATED_RISK_THRESHOLD),
        "high_risk_band": evaluate(risk, y_val, env.HIGH_RISK_THRESHOLD),
    }
    print(json.dumps(metrics, indent=2))

    env.MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "model": model,
            "feature_columns": env.FEATURE_COLUMNS,
            "calibration_scores": calibration,
            # Normal-traffic feature statistics power the signal explanations.
            "feature_means": X_train.mean(axis=0),
            "feature_stds": np.maximum(X_train.std(axis=0), 1e-9),
            "amount_median": float(np.median(amounts)),
            "amount_p999": float(np.percentile(amounts, 99.9)),
            "metadata": {
                "version": "isoforest-v2",
                "trained_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "n_train": len(train_idx),
                "metrics": metrics,
            },
        },
        env.MODEL_PATH,
    )
    print(f"Saved model to {env.MODEL_PATH}")

    if metrics["roc_auc"] < 0.9:
        print("WARNING: ROC-AUC below 0.9 — check the training data.", file=sys.stderr)


if __name__ == "__main__":
    main()
