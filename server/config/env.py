"""Central configuration. Every value can be overridden via environment variables."""

import os
from pathlib import Path

from dotenv import load_dotenv

SERVER_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(SERVER_ROOT / ".env")

DATASET_PATH = Path(os.getenv("FRAUD_RADAR_DATASET", SERVER_ROOT / "data" / "creditcard.csv"))
MODEL_PATH = Path(os.getenv("FRAUD_RADAR_MODEL", SERVER_ROOT / "model" / "isolation_forest.joblib"))
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{SERVER_ROOT / 'data' / 'fraud_radar.db'}")

KAFKA_BOOTSTRAP = os.getenv("KAFKA_BOOTSTRAP", "localhost:9092")
TOPIC_TRANSACTIONS = os.getenv("TOPIC_TRANSACTIONS", "transactions")
TOPIC_SCORED = os.getenv("TOPIC_SCORED", "scored-transactions")
TOPIC_ALERTS = os.getenv("TOPIC_ALERTS", "fraud-alerts")

API_URL = os.getenv("FRAUD_RADAR_API", "http://localhost:8000")
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")

# Auth
JWT_SECRET = os.getenv("JWT_SECRET", "dev-only-change-me-this-is-not-a-production-secret")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "168"))  # 7 days
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")

# Shared secret for service-to-service calls (streaming consumer -> /score).
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "dev-internal-key")

# Feature columns the model consumes, in order. Time is dropped: it is a
# dataset artifact (seconds since first transaction), not a fraud signal.
FEATURE_COLUMNS = [f"V{i}" for i in range(1, 29)] + ["Amount"]

# Risk scores are integers 0-99. A score of 65+ means elevated risk (routed
# to manual review); 75+ means high risk (blocked outright). The calibration
# in model/train.py anchors these cutoffs to percentiles of normal traffic:
# 65 == "more anomalous than 99% of legitimate transactions", 75 == top 0.1%.
ELEVATED_RISK_THRESHOLD = int(os.getenv("ELEVATED_RISK_THRESHOLD", "65"))
HIGH_RISK_THRESHOLD = int(os.getenv("HIGH_RISK_THRESHOLD", "75"))

# Percentile-of-normal-traffic -> 0-99 score mapping (piecewise linear).
SCORE_ANCHORS_PERCENTILE = [0.0, 99.0, 99.9, 100.0]
SCORE_ANCHORS_SCORE = [0.0, 65.0, 75.0, 99.0]
