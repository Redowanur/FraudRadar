# Fraud Radar

A full-stack, [Stripe Radar](https://stripe.com/radar)-inspired fraud detection application.
Payments stream through Kafka, get scored **0–99 in ~25 ms** by a layered engine
(rules + Isolation Forest), and land in a live review queue where analysts approve or
block borderline payments with a one-line reason and a full score breakdown.

```
                        ┌──────────────────────── server ────────────────────────┐
creditcard.csv ─▶ producer ─▶ [transactions] ─▶ consumer ─▶ POST /score ─▶ SQLite
                    (Kafka)                        │      (rules + ML, FastAPI)
                                                   ├─▶ [scored-transactions]
                                                   └─▶ [fraud-alerts]
                                                              ▲
   client (Next.js) ─ landing · auth · review queue ─ /api/* ─┘
```

## Risk scores and decisions

Every payment gets a granular **0–99 risk score** — calibrated as a percentile against
legitimate traffic, so a 65 literally means "more anomalous than 99% of normal payments".

| score | category | decision |
|---|---|---|
| 0–64 | ✓ safe | approved automatically |
| 65–74 | ▲ elevated risk | routed to **manual review** — approve/block buttons in the queue and details page |
| 75–99 | ⛔ high risk | **blocked** — too risky to let through |

Fraud occurs in roughly 1 in 1,000 online payments, which makes false positives as
costly as fraud itself. The thresholds anchor to the top 1% / top 0.1% of traffic so the
system stops fraud without sinking the approval rate.

**Layered, Stripe-style:** a deterministic **rules layer** (extreme amounts, pile-ups of
out-of-range signals) runs alongside the **ML layer** (Isolation Forest trained on
legitimate transactions only), and **manual review** acts as the third layer — a
precision/recall lever the model can't provide alone.

Model card (validated on 56,863 held-out normals + all 492 frauds):

| metric | value |
|---|---|
| ROC-AUC | 0.953 |
| elevated band (≥65) | 76% of fraud caught, ~2.4% of traffic flagged |
| high band (≥75) | 63% precision on auto-blocks |
| scoring latency | ~25 ms |

> The dataset's features are PCA-anonymized (V1–V28), so the human-readable signal
> names shown in the UI ("payment velocity", "card testing indicator", …) are
> illustrative labels; the deviation magnitudes behind them are real measurements.

## Repository layout

```
├── docker-compose.yml       # single-node Kafka (KRaft)
├── server/                  # Python backend
│   ├── data/creditcard.csv  # Kaggle credit-card fraud dataset (you provide)
│   ├── config/env.py        # all settings, env-overridable
│   ├── db/                  # SQLAlchemy models: users, transactions
│   ├── model/               # train.py, model.py (scoring engine), artifact
│   ├── api/                 # FastAPI: auth (JWT + Google), scoring, queue, review
│   ├── streaming/           # Kafka producer (CSV replay) + consumer
│   └── requirements.txt
└── client/                  # Next.js 16 + TypeScript + Tailwind v4 frontend
    ├── app/                 # landing, /login, /signup, /dashboard, txn details
    ├── components/          # hero, queue, badges, score meter, Google button
    └── lib/                 # API client, auth context, types
```

## Getting started

Prereqs: Python 3.12+, Node 20+, Docker, and
[creditcard.csv](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud) at
`server/data/creditcard.csv`.

### 1. Backend

```bash
python3 -m venv .venv
.venv/bin/pip install -r server/requirements.txt
cd server
../.venv/bin/python -m model.train                          # ~1 min, saves model/isolation_forest.joblib
../.venv/bin/python -m uvicorn api.main:app --port 8000     # API at localhost:8000 (docs at /docs)
```

### 2. Streaming

```bash
docker compose up -d                                        # Kafka at localhost:9092
cd server
../.venv/bin/python -m streaming.consumer                   # Kafka -> /score -> DB + result topics
../.venv/bin/python -m streaming.producer --tps 50          # replay payments at 50 tx/s
```

Producer pacing: `--tps N` fixed rate, `--speed 600` to replay the dataset's own
timestamps at 600×, `--limit N` / `--start N` to slice.

### 3. Frontend

```bash
cd client
yarn install
yarn dev        # http://localhost:3000  (rewrites /api/* -> localhost:8000)
```

Sign up on the site, or use the seeded demo account: **demo@fraudradar.dev / demo1234**.

### 4. Google login (optional)

1. Create an OAuth 2.0 **Web application** client at
   [console.cloud.google.com/apis/credentials](https://console.cloud.google.com/apis/credentials)
   with `http://localhost:3000` as an authorized JavaScript origin.
2. Put the client ID in both places:
   - `server/.env` → `GOOGLE_CLIENT_ID=...` (see `server/.env.example`)
   - `client/.env.local` → `NEXT_PUBLIC_GOOGLE_CLIENT_ID=...`
3. Restart both servers — the "Continue with Google" button appears on /login and /signup.

## API surface

| endpoint | auth | purpose |
|---|---|---|
| `POST /auth/register` `POST /auth/login` `POST /auth/google` | — | issue JWT |
| `GET /auth/me` | JWT | current user |
| `POST /score` | internal `X-API-Key` | score + persist a payment (used by the consumer) |
| `GET /transactions?category=&status=` | JWT | review queue with counts |
| `GET /transactions/{id}` | JWT | full picture: signals, rule hits, percentile |
| `POST /transactions/{id}/review` | JWT | approve / block a pending payment |
| `GET /stats` | JWT | dashboard tiles |

## How it detects fraud (the short version)

1. **Train on the normal.** The Isolation Forest never sees a fraud label — it learns
   what legitimate traffic looks like from 227k normal payments.
2. **Score by strangeness.** At decision time the raw anomaly score becomes a percentile
   vs. held-out normal traffic, then a 0–99 score via fixed anchor points (99% → 65,
   99.9% → 75).
3. **Layer the signals.** Deterministic rules can only *escalate* a score, never lower
   it. Every flagged payment carries a one-line reason plus its top deviating signals.
4. **Keep humans in the loop.** The elevated band is deliberately routed to people:
   reviewers reshape the precision/recall trade-off with context the model can't see.

References: [How Stripe Detects Fraud (ByteByteGo)](https://blog.bytebytego.com/p/how-stripe-detects-fraudulent-transactions) ·
[Payment fraud detection & approval rates (Stripe)](https://stripe.com/resources/more/payment-fraud-detection-and-approval-rates) ·
[How ML works for payment fraud detection (Stripe)](https://stripe.com/resources/more/how-machine-learning-works-for-payment-fraud-detection-and-prevention)
