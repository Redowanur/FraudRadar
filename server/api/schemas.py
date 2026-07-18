from pydantic import BaseModel, EmailStr, Field, create_model

from config import env

# ---- auth -------------------------------------------------------------


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class GoogleLoginRequest(BaseModel):
    id_token: str


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    avatar_url: str | None = None


class AuthResponse(BaseModel):
    token: str
    user: UserOut


# ---- scoring ----------------------------------------------------------

# One float field per model feature (V1..V28, Amount), so the request schema
# always matches env.FEATURE_COLUMNS.
TransactionFeatures = create_model(
    "TransactionFeatures",
    **{col: (float, ...) for col in env.FEATURE_COLUMNS},
)


class ScoreRequest(TransactionFeatures):
    transaction_id: str
    actual_label: int | None = None  # demo ground truth, never used in scoring


class SignalOut(BaseModel):
    feature: str
    label: str
    z_score: float
    value: float
    source: str


class ScoreResponse(BaseModel):
    transaction_id: str
    amount: float
    risk_score: int
    category: str
    status: str
    reason: str | None
    model_version: str
    processing_ms: float


# ---- transactions queue ------------------------------------------------


class TransactionRow(BaseModel):
    id: str
    amount: float
    risk_score: int
    category: str
    status: str
    reason: str | None
    scored_at: str
    reviewed_by_name: str | None = None
    review_action: str | None = None


class TransactionDetail(TransactionRow):
    percentile: float
    model_version: str
    signals: list[SignalOut]
    rule_hits: list[str]
    actual_label: int | None
    reviewed_at: str | None = None


class QueueResponse(BaseModel):
    transactions: list[TransactionRow]
    counts: dict[str, int]  # per category, unfiltered
    pending_review: int


class ReviewRequest(BaseModel):
    action: str = Field(pattern="^(approve|block)$")
