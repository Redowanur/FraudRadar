import datetime
import json
import time

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from api import security
from api.schemas import (QueueResponse, ReviewRequest, ScoreRequest,
                         ScoreResponse, SignalOut, TransactionDetail,
                         TransactionRow)
from config import env
from db.database import get_db
from db.models import Transaction, User, utcnow
from model.model import CATEGORY_ELEVATED, CATEGORY_HIGH

router = APIRouter(tags=["transactions"])

CATEGORY_STATUS = {
    "safe": "approved",
    CATEGORY_ELEVATED: "pending_review",
    CATEGORY_HIGH: "blocked",
}


def get_scorer():
    from api.main import state

    return state["scorer"]


# ---- scoring (internal, called by the streaming consumer) ---------------


@router.post("/score", response_model=ScoreResponse,
             dependencies=[Depends(security.require_internal_key)])
def score(body: ScoreRequest, db: Session = Depends(get_db)):
    t0 = time.perf_counter()
    scorer = get_scorer()
    txn = body.model_dump()
    result = scorer.score_transaction(txn)
    status_ = CATEGORY_STATUS[result.category]

    row = db.get(Transaction, body.transaction_id)
    if row is None:
        row = Transaction(id=body.transaction_id)
        db.add(row)
    row.amount = txn["Amount"]
    row.risk_score = result.risk_score
    row.percentile = result.percentile
    row.category = result.category
    row.status = status_
    row.reason = result.reason
    row.signals_json = json.dumps([vars(s) for s in result.signals])
    row.rule_hits_json = json.dumps(result.rule_hits)
    row.features_json = json.dumps({c: txn[c] for c in env.FEATURE_COLUMNS})
    row.actual_label = body.actual_label
    row.model_version = scorer.metadata["version"]
    row.scored_at = utcnow()
    db.commit()

    return ScoreResponse(
        transaction_id=body.transaction_id,
        amount=txn["Amount"],
        risk_score=result.risk_score,
        category=result.category,
        status=status_,
        reason=result.reason,
        model_version=scorer.metadata["version"],
        processing_ms=round((time.perf_counter() - t0) * 1000, 3),
    )


# ---- queue / details / review (authenticated reviewers) ------------------


def iso_utc(dt: datetime.datetime | None) -> str | None:
    """SQLite returns naive datetimes; re-attach UTC so browsers parse correctly."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    return dt.isoformat()


def _row(t: Transaction, reviewer_name: str | None = None) -> TransactionRow:
    return TransactionRow(
        id=t.id,
        amount=t.amount,
        risk_score=t.risk_score,
        category=t.category,
        status=t.status,
        reason=t.reason,
        scored_at=iso_utc(t.scored_at) or "",
        reviewed_by_name=reviewer_name,
        review_action=t.review_action,
    )


@router.get("/transactions", response_model=QueueResponse)
def queue(
    category: str | None = Query(default=None, pattern="^(safe|elevated_risk|high_risk)$"),
    status_: str | None = Query(default=None, alias="status",
                                pattern="^(approved|pending_review|blocked)$"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _user: User = Depends(security.get_current_user),
):
    q = db.query(Transaction)
    if category:
        q = q.filter(Transaction.category == category)
    if status_:
        q = q.filter(Transaction.status == status_)
    rows = q.order_by(Transaction.scored_at.desc(), Transaction.id.desc()) \
            .offset(offset).limit(limit).all()

    counts = dict(db.query(Transaction.category, func.count())
                  .group_by(Transaction.category).all())
    pending = db.query(func.count()).select_from(Transaction) \
                .filter(Transaction.status == "pending_review").scalar()

    return QueueResponse(
        transactions=[_row(t) for t in rows],
        counts={c: counts.get(c, 0) for c in ("safe", "elevated_risk", "high_risk")},
        pending_review=pending or 0,
    )


@router.get("/transactions/{txn_id}", response_model=TransactionDetail)
def detail(txn_id: str, db: Session = Depends(get_db),
           _user: User = Depends(security.get_current_user)):
    t = db.get(Transaction, txn_id)
    if t is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transaction not found")
    reviewer = db.get(User, t.reviewed_by) if t.reviewed_by else None
    base = _row(t, reviewer.name if reviewer else None)
    return TransactionDetail(
        **base.model_dump(),
        percentile=t.percentile,
        model_version=t.model_version,
        signals=[SignalOut(**s) for s in json.loads(t.signals_json)],
        rule_hits=json.loads(t.rule_hits_json),
        actual_label=t.actual_label,
        reviewed_at=iso_utc(t.reviewed_at),
    )


@router.post("/transactions/{txn_id}/review", response_model=TransactionRow)
def review(txn_id: str, body: ReviewRequest, db: Session = Depends(get_db),
           user: User = Depends(security.get_current_user)):
    t = db.get(Transaction, txn_id)
    if t is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transaction not found")
    if t.status != "pending_review":
        raise HTTPException(status.HTTP_409_CONFLICT,
                            f"Transaction is '{t.status}', not pending review")
    t.status = "approved" if body.action == "approve" else "blocked"
    t.review_action = body.action
    t.reviewed_by = user.id
    t.reviewed_at = utcnow()
    db.commit()
    return _row(t, user.name)


@router.get("/stats")
def stats(db: Session = Depends(get_db), _user: User = Depends(security.get_current_user)):
    total = db.query(func.count()).select_from(Transaction).scalar() or 0
    counts = dict(db.query(Transaction.category, func.count())
                  .group_by(Transaction.category).all())
    statuses = dict(db.query(Transaction.status, func.count())
                    .group_by(Transaction.status).all())
    flagged = counts.get(CATEGORY_ELEVATED, 0) + counts.get(CATEGORY_HIGH, 0)
    last_hour = db.query(func.count()).select_from(Transaction).filter(
        Transaction.scored_at >= utcnow() - datetime.timedelta(hours=1)).scalar() or 0
    return {
        "total": total,
        "categories": {c: counts.get(c, 0) for c in ("safe", "elevated_risk", "high_risk")},
        "statuses": {s: statuses.get(s, 0) for s in ("approved", "pending_review", "blocked")},
        "flag_rate": round(flagged / total, 4) if total else 0.0,
        "scored_last_hour": last_hour,
    }
