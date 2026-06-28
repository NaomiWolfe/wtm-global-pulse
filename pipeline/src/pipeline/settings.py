from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    advocu_token_url: str
    advocu_client_id: str
    advocu_client_secret: str
    advocu_base_url: str = "https://api.advocu.com/api/v1/wtm"
    advocu_page_size: int = 100

    mongodb_uri: str
    mongodb_db: str = "wtm_pulse"
    mongodb_ambassadors_collection: str = "ambassadors"
    mongodb_geocode_cache_collection: str = "geocode_cache"
    mongodb_raw_members_collection: str = "raw_members"

    store_raw_payloads: bool = True

    nominatim_user_agent: str = (
        "wtm-global-pulse/0.1 (https://github.com/wtm/wtm-global-pulse)"
    )
    nominatim_min_delay_seconds: float = 1.1

    log_level: str = "INFO"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
