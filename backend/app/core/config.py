from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Absolute path so .env loads correctly regardless of the process's cwd at
# import time (e.g. a WSGI server that chdir()s elsewhere before importing
# the app) - a relative ".env" silently resolved to the wrong file in that
# case, causing production to fall back to the dev-default SQLite path.
_ENV_FILE = Path(__file__).resolve().parent.parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=_ENV_FILE, extra="ignore")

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
    # Admin is upward-only and not restricted to viewers (see verify_admin) -
    # meant for the app owner to regain admin access on any account, not a
    # general-purpose privilege-escalation path for arbitrary viewers.
    VERIFICATION_PASSPHRASE_ADMIN: str = "ARJIX"

    # Optional shared secret for the /sms/inbound webhook - the sending phone
    # number alone is public/guessable, so once a real SMS gateway is wired
    # up, configure its forwarding URL to include this as a query param.
    # Empty by default: no secret is required until one is explicitly set.
    SMS_WEBHOOK_SECRET: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
