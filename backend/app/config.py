import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


_VALID_DB_PREFIXES = (
    "sqlite:",
    "postgres://",
    "postgresql://",
    "postgresql+psycopg2://",
)


def _is_hosted() -> bool:
    return (
        os.environ.get("VERCEL") == "1"
        or os.environ.get("RENDER") == "true"
        or bool(os.environ.get("RENDER_EXTERNAL_URL"))
    )


def _default_database_url() -> str:
    for env_key in ("DATABASE_URL", "POSTGRES_URL", "POSTGRES_PRISMA_URL"):
        val = os.environ.get(env_key, "").strip()
        if val and val.startswith(_VALID_DB_PREFIXES):
            return val
    if _is_hosted():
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
    cookie_secure: bool = _is_hosted()
    cookie_samesite: str = (
        "none"
        if (os.environ.get("RENDER") == "true" or bool(os.environ.get("RENDER_EXTERNAL_URL")))
        else "lax"
    )
    frontend_url: str | None = None
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:8000,http://127.0.0.1:8000,"
        "https://travel-mate-ai-phi.vercel.app,"
        "https://travel-mate-ai-beryl.vercel.app"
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
    def database_config_warning(self) -> str | None:
        raw = (
            os.environ.get("DATABASE_URL")
            or os.environ.get("POSTGRES_URL")
            or os.environ.get("POSTGRES_PRISMA_URL")
            or self.database_url
        ).strip()
        if raw and not raw.startswith(_VALID_DB_PREFIXES):
            return (
                "Invalid DATABASE_URL (looks like an API key rather than a postgresql:// connection URI). "
                "Using temporary SQLite fallback until DATABASE_URL is updated."
            )
        return None

    @property
    def resolved_database_url(self) -> str:
        raw = (
            os.environ.get("DATABASE_URL")
            or os.environ.get("POSTGRES_URL")
            or os.environ.get("POSTGRES_PRISMA_URL")
            or self.database_url
        ).strip()
        if not raw or not raw.startswith(_VALID_DB_PREFIXES):
            return "sqlite:////tmp/travelmate.db" if _is_hosted() else "sqlite:///./travelmate.db"
        if raw.startswith("postgres://"):
            raw = "postgresql+psycopg2://" + raw[len("postgres://") :]
        elif raw.startswith("postgresql://"):
            raw = "postgresql+psycopg2://" + raw[len("postgresql://") :]

        # Safely encode unescaped '@' inside DB password (e.g. pass@ -> pass%40)
        if "://" in raw and "@" in raw:
            scheme, rest = raw.split("://", 1)
            creds, host_part = rest.rsplit("@", 1)
            if ":" in creds and "@" in creds:
                user, pwd = creds.split(":", 1)
                raw = f"{scheme}://{user}:{pwd.replace('@', '%40')}@{host_part}"
        return raw

    @property
    def cors_origins_list(self) -> list[str]:
        origins = [origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()]
        for extra in (
            self.frontend_url,
            os.environ.get("FRONTEND_URL"),
            os.environ.get("RENDER_EXTERNAL_URL"),
        ):
            if extra and extra.strip():
                clean = extra.strip().rstrip("/")
                if clean not in origins:
                    origins.append(clean)
        vercel_url = os.environ.get("VERCEL_URL", "").strip()
        if vercel_url:
            https_origin = f"https://{vercel_url}"
            if https_origin not in origins:
                origins.append(https_origin)
        return origins


settings = Settings()
