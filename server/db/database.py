from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from config import env

engine = create_engine(
    env.DATABASE_URL,
    connect_args={"check_same_thread": False} if env.DATABASE_URL.startswith("sqlite") else {},
)

if env.DATABASE_URL.startswith("sqlite"):
    # WAL + NORMAL keeps per-transaction commits at ~1ms instead of a full
    # fsync each — the scoring endpoint commits on every streamed payment.
    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_conn, _record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA journal_mode=WAL")
        cur.execute("PRAGMA synchronous=NORMAL")
        cur.close()
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def init_db() -> None:
    from db import models  # noqa: F401 — register mappings

    Base.metadata.create_all(engine)


def get_db():
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()
