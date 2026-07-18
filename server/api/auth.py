from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from api import security
from api.schemas import (AuthResponse, GoogleLoginRequest, LoginRequest,
                         RegisterRequest, UserOut)
from db.database import get_db
from db.models import User

router = APIRouter(prefix="/auth", tags=["auth"])


def _auth_response(user: User) -> AuthResponse:
    return AuthResponse(token=security.create_access_token(user),
                        user=UserOut.model_validate(user, from_attributes=True))


@router.post("/register", response_model=AuthResponse, status_code=201)
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    email = body.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(email=email, name=body.name,
                password_hash=security.hash_password(body.password))
    db.add(user)
    db.commit()
    return _auth_response(user)


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.lower()).first()
    if user is None or user.password_hash is None or not security.verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    return _auth_response(user)


@router.post("/google", response_model=AuthResponse)
def google_login(body: GoogleLoginRequest, db: Session = Depends(get_db)):
    claims = security.verify_google_id_token(body.id_token)
    email = claims["email"].lower()
    user = db.query(User).filter(User.google_sub == claims["sub"]).first()
    if user is None:
        user = db.query(User).filter(User.email == email).first()  # link existing account
    if user is None:
        user = User(email=email, name=claims.get("name") or email.split("@")[0])
        db.add(user)
    user.google_sub = claims["sub"]
    user.avatar_url = claims.get("picture")
    db.commit()
    return _auth_response(user)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(security.get_current_user)):
    return UserOut.model_validate(user, from_attributes=True)
