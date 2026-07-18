"""Fraud Radar API.

Run from server/:  uvicorn api.main:app --port 8000
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api import auth, transactions
from config import env
from db.database import init_db
from model.model import RiskScorer

state: dict = {"scorer": None}


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    state["scorer"] = RiskScorer()
    yield


app = FastAPI(title="Fraud Radar", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=env.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(transactions.router)


@app.get("/health")
def health():
    scorer = state["scorer"]
    return {
        "status": "ok",
        "model_version": scorer.metadata["version"] if scorer else None,
        "google_login": bool(env.GOOGLE_CLIENT_ID),
    }
