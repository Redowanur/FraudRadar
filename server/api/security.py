"""Password hashing, JWT issuing/validation, Google ID-token verification."""

import datetime

import bcrypt
import httpx
import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from config import env
from db.database import get_db
from db.models import User

bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def create_access_token(user: User) -> str:
    now = datetime.datetime.now(datetime.timezone.utc)
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "iat": now,
        "exp": now + datetime.timedelta(hours=env.JWT_EXPIRE_HOURS),
    }
    return jwt.encode(payload, env.JWT_SECRET, algorithm=env.JWT_ALGORITHM)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    try:
        payload = jwt.decode(credentials.credentials, env.JWT_SECRET, algorithms=[env.JWT_ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    user = db.get(User, int(payload["sub"]))
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User no longer exists")
    return user


def require_internal_key(x_api_key: str | None = Header(default=None)) -> None:
    """Guards service-to-service endpoints (the streaming consumer)."""
    if x_api_key != env.INTERNAL_API_KEY:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid internal API key")


def verify_google_id_token(id_token: str) -> dict:
    """Validate a Google ID token and return its claims.

    Uses Google's tokeninfo endpoint — fine at login volumes; a
    high-traffic service would verify the JWT signature locally instead.
    """
    if not env.GOOGLE_CLIENT_ID:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE,
                            "Google login is not configured (set GOOGLE_CLIENT_ID)")
    resp = httpx.get("https://oauth2.googleapis.com/tokeninfo",
                     params={"id_token": id_token}, timeout=10.0)
    if resp.status_code != 200:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid Google token")
    claims = resp.json()
    if claims.get("aud") != env.GOOGLE_CLIENT_ID:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Google token audience mismatch")
    if claims.get("email_verified") not in ("true", True):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Google account email not verified")
    return claims
