from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ENV: str = "development"
    SECRET_KEY: str = "dev-secret-key-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14

    DATABASE_URL: str = "sqlite:///./safelink.db"
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # Shared passphrases that self-promote a viewer into a trusted role.
    # Separate words so a courier can't accidentally (or deliberately) grant
    # themselves stock-editing rights - see app/api/routes/auth.py.
    VERIFICATION_PASSPHRASE_COURIER: str = "arjix"
    VERIFICATION_PASSPHRASE_CLINIC: str = "arjix-clinic"

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
