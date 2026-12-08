"""Environment-driven configuration.

Production deliberately has no fallback secret. The old project shipped
SECRET_KEY = "dev-carelink-secret-change-me" as a default, which meant anyone
who read the source could forge a signed session cookie for any user, including
the admin. ProductionConfig.init_app now refuses to start without real values.
"""

import os
from pathlib import Path

from dotenv import load_dotenv

# The class bodies below read os.environ as they are evaluated, so .env has to
# be loaded before this module finishes importing. The Flask CLI loads it for
# us, but gunicorn and a plain `python -c "import app"` do not - which meant
# the application behaved differently depending on how it was started, and a
# missing key degraded the assistant silently. The path is absolute so the
# working directory does not matter either.
load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def _origins_from_env(default: str) -> list[str]:
    raw = os.environ.get("FRONTEND_ORIGINS", default)
    return [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]


class Config:
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"

    # SSLCommerz sandbox. Never commit real values - use .env locally and
    # GitHub Actions secrets in CI.
    # How many days ahead a patient may book. Past this a doctor's weekly
    # window stops being a reliable promise.
    APPOINTMENT_HORIZON_DAYS = int(os.environ.get("APPOINTMENT_HORIZON_DAYS", 60))

    SSLCOMMERZ_STORE_ID = os.environ.get("SSLCOMMERZ_STORE_ID")
    SSLCOMMERZ_STORE_PASSWORD = os.environ.get("SSLCOMMERZ_STORE_PASSWORD")
    SSLCOMMERZ_SANDBOX = os.environ.get("SSLCOMMERZ_SANDBOX", "true").lower() not in (
        "0",
        "false",
        "no",
    )

    # Where SSLCommerz sends the patient back, and where it posts its IPN.
    # Must be reachable from the internet for IPN to arrive at all, which
    # localhost is not - see docs/PAYMENTS.md.
    PUBLIC_BASE_URL = os.environ.get("PUBLIC_BASE_URL", "http://127.0.0.1:5000").rstrip("/")
    OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY")
    OPENROUTER_MODEL = os.environ.get("OPENROUTER_MODEL", "openrouter/auto")
    OPENROUTER_URL = os.environ.get(
        "OPENROUTER_URL", "https://openrouter.ai/api/v1/chat/completions"
    )
    OPENROUTER_TIMEOUT = int(os.environ.get("OPENROUTER_TIMEOUT", "40"))

    @staticmethod
    def init_app(app):
        """Hook for per-environment validation."""


class DevelopmentConfig(Config):
    DEBUG = True
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-never-deploy-this")
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", "sqlite:///caresphere-dev.db")
    # Allow local development origins across common development hosts and ports.
    FRONTEND_ORIGINS = _origins_from_env(
        "http://127.0.0.1:5500,http://localhost:5500,http://0.0.0.0:5500,"
        "http://127.0.0.1:5501,http://localhost:5501,http://0.0.0.0:5501,"
        "http://127.0.0.1:3000,http://localhost:3000,http://0.0.0.0:3000"
    )


class TestingConfig(Config):
    TESTING = True
    SECRET_KEY = "testing-key-not-secret"
    SQLALCHEMY_DATABASE_URI = "sqlite://"
    FRONTEND_ORIGINS = [
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://0.0.0.0:5500",
    ]


class ProductionConfig(Config):
    DEBUG = False
    SESSION_COOKIE_SECURE = True
    SECRET_KEY = os.environ.get("SECRET_KEY")
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL")
    FRONTEND_ORIGINS = _origins_from_env("")

    @staticmethod
    def init_app(app):
        missing = [
            name for name in ("SECRET_KEY", "SQLALCHEMY_DATABASE_URI") if not app.config.get(name)
        ]
        if missing:
            raise RuntimeError("Refusing to start in production without: " + ", ".join(missing))
        if not app.config["FRONTEND_ORIGINS"]:
            raise RuntimeError("FRONTEND_ORIGINS must be set in production")


config_by_name = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}
