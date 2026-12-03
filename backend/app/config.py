from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./agrimart.db"
    secret_key: str = "dev-only-secret-change-me"
    access_token_minutes: int = 30
    refresh_token_days: int = 14
    cors_origins: str = "http://localhost:5173"
    anthropic_api_key: str = ""  # enables the AI assistant and Crop Doctor; leave empty for basic offline mode
    anthropic_model: str = "claude-opus-5-5"  # e.g. claude-sonnet-5-5 for lower cost
    ai_requests_per_hour: int = 40  # per user; a photo diagnosis counts as 3
    seed_demo_orders: bool = True  # fill an empty store with sample orders so the admin dashboard has something to show


settings = Settings()
