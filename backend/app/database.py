from collections.abc import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings

resolved_url = settings.resolved_database_url
engine_kwargs: dict = {"pool_pre_ping": True}
if resolved_url.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(resolved_url, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base declarative class for SQLAlchemy ORM models."""


_tables_initialized = False


def ensure_tables() -> None:
    """Create database tables idempotently (safe for both uvicorn lifespan and serverless cold starts)."""
    global _tables_initialized
    if not _tables_initialized:
        import app.models  # noqa: F401
        Base.metadata.create_all(bind=engine)
        _tables_initialized = True


def get_db() -> Generator[Session, None, None]:
    """Provide a transactional database session per request."""
    ensure_tables()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
