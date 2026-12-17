import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_database_url() -> str:
    for env_key in ("DATABASE_URL", "POSTGRES_URL", "POSTGRES_PRISMA_URL"):
        val = os.environ.get(env_key, "").strip()
        if val:
            return val
    if os.environ.get("VERCEL") == "1":
        return "sqlite:////tmp/travelmate.db"
    return "sqlite:///./travelmate.db"


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or backend/.env."""

    database_url: str = _default_database_url()
    secret_key: str = ""
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    remember_token_expire_days: int = 14
    cookie_name: str = "access_token"
    cookie_secure: bool = os.environ.get("VERCEL") == "1"
    cookie_samesite: str = "lax"
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:8000,http://127.0.0.1:8000,"
        "https://travel-mate-ai-phi.vercel.app"
    )

    # AI, Maps, and Weather keys (optional; loaded strictly from environment)
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-4-hydrogen"
    google_maps_api_key: str | None = None
    openweather_api_key: str | None = None

    model_config = SettingsConfigDict(
        env_file=str(Path(__file__).resolve().parent.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def resolved_database_url(self) -> str:
        url = (
            os.environ.get("DATABASE_URL")
            or os.environ.get("POSTGRES_URL")
            or os.environ.get("POSTGRES_PRISMA_URL")
            or self.database_url
        ).strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg2://" + url[len("postgres://") :]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg2://" + url[len("postgresql://") :]
        return url

    @property
    def cors_origins_list(self) -> list[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        vercel_url = os.environ.get("VERCEL_URL", "").strip()
        if vercel_url:
            https_origin = f"https://{vercel_url}"
            if https_origin not in origins:
                origins.append(https_origin)
        return origins


settings = Settings()
