from contextlib import asynccontextmanager
import os
from pathlib import Path
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.config import settings
from app.database import engine, ensure_tables, get_db
from app.models import BudgetRecord, ChatMessageRecord, ItineraryRecord, Trip, User
from app.routers import auth, budgets, chat, explore, itineraries, trips
from app.schemas import DatabaseStatusResponse

DIST_DIR = Path(__file__).resolve().parent.parent / "dist"
API_PREFIXES = (
    "auth/",
    "trips/",
    "chat/",
    "explore/",
    "itineraries/",
    "budgets/",
    "db/",
    "docs",
    "redoc",
    "openapi.json",
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Ensure database tables exist on application startup."""
    ensure_tables()
    yield


app = FastAPI(
    title="TravelMate AI",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(trips.router)
app.include_router(chat.router)
app.include_router(explore.router)
app.include_router(itineraries.router)
app.include_router(budgets.router)


@app.get("/health", tags=["Health"])
def health() -> dict[str, str]:
    """Health check endpoint."""
    return {"status": "ok"}


@app.get("/db/status", response_model=DatabaseStatusResponse, tags=["Health"])
def database_status(db: Session = Depends(get_db)) -> DatabaseStatusResponse:
    """Verify database connectivity and return active table row counts."""
    db.execute(text("SELECT 1"))
    counts = {
        "users": int(db.scalar(select(func.count()).select_from(User)) or 0),
        "trips": int(db.scalar(select(func.count()).select_from(Trip)) or 0),
        "chat_messages": int(db.scalar(select(func.count()).select_from(ChatMessageRecord)) or 0),
        "itineraries": int(db.scalar(select(func.count()).select_from(ItineraryRecord)) or 0),
        "budgets": int(db.scalar(select(func.count()).select_from(BudgetRecord)) or 0),
    }
    dialect = engine.dialect.name
    is_hosted_tmp = (
        os.environ.get("VERCEL") == "1"
        or os.environ.get("RENDER") == "true"
        or bool(os.environ.get("RENDER_EXTERNAL_URL"))
    ) and dialect == "sqlite"
    note = settings.database_config_warning or (
        "Using temporary /tmp SQLite in hosted mode. Set DATABASE_URL to your PostgreSQL URI for persistent cloud storage."
        if is_hosted_tmp
        else None
    )
    return DatabaseStatusResponse(
        connected=True,
        dialect=dialect,
        persistent=not is_hosted_tmp and settings.database_config_warning is None,
        note=note,
        tables=counts,
    )


if (DIST_DIR / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")

if (DIST_DIR / "images").is_dir():
    app.mount("/images", StaticFiles(directory=DIST_DIR / "images"), name="images")


@app.get("/{full_path:path}", include_in_schema=False)
def serve_spa(full_path: str):
    """Serve the built React SPA and static root files from the single unified server."""
    if full_path.startswith(API_PREFIXES):
        raise HTTPException(status_code=404, detail="Not found")

    if not (DIST_DIR / "index.html").is_file():
        raise HTTPException(
            status_code=404,
            detail="Frontend build (dist/index.html) not found. Run `npm run build` first.",
        )

    if full_path:
        candidate = (DIST_DIR / full_path).resolve()
        if candidate.is_relative_to(DIST_DIR.resolve()) and candidate.is_file():
            return FileResponse(candidate)

    return FileResponse(DIST_DIR / "index.html")
