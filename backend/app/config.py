from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or backend/.env."""

    database_url: str = "sqlite:///./travelmate.db"
    secret_key: str
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    remember_token_expire_days: int = 14
    cookie_name: str = "access_token"
    cookie_secure: bool = False
    cookie_samesite: str = "lax"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174"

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
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
