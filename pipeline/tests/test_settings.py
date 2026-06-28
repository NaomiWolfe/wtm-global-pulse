import pytest
from pydantic import ValidationError

from pipeline.settings import Settings, get_settings

REQUIRED = {
    "advocu_token_url": "https://auth.advocu.test/token",
    "advocu_client_id": "cid",
    "advocu_client_secret": "secret",
    "mongodb_uri": "mongodb://localhost:27017",
}


def _settings(**overrides) -> Settings:
    return Settings(_env_file=None, **{**REQUIRED, **overrides})


def test_defaults_applied_when_only_required_given():
    s = _settings()
    assert s.advocu_base_url == "https://api.advocu.com/api/v1/wtm"
    assert s.advocu_page_size == 100
    assert s.mongodb_db == "wtm_pulse"
    assert s.mongodb_ambassadors_collection == "ambassadors"
    assert s.mongodb_geocode_cache_collection == "geocode_cache"
    assert s.mongodb_raw_members_collection == "raw_members"
    assert s.store_raw_payloads is True
    assert s.nominatim_min_delay_seconds == 1.1
    assert s.log_level == "INFO"


def test_overrides_take_effect():
    s = _settings(mongodb_db="other", advocu_page_size=25, store_raw_payloads=False)
    assert s.mongodb_db == "other"
    assert s.advocu_page_size == 25
    assert s.store_raw_payloads is False


def test_missing_required_field_raises():
    incomplete = {k: v for k, v in REQUIRED.items() if k != "mongodb_uri"}
    with pytest.raises(ValidationError):
        Settings(_env_file=None, **incomplete)


def test_reads_from_environment(monkeypatch):
    for key, value in REQUIRED.items():
        monkeypatch.setenv(key.upper(), value)
    monkeypatch.setenv("ADVOCU_PAGE_SIZE", "7")
    s = Settings(_env_file=None)
    assert s.advocu_client_id == "cid"
    assert s.advocu_page_size == 7


def test_get_settings_is_cached(monkeypatch):
    for key, value in REQUIRED.items():
        monkeypatch.setenv(key.upper(), value)
    get_settings.cache_clear()
    try:
        first = get_settings()
        second = get_settings()
        assert first is second  # lru_cache returns the same instance
    finally:
        get_settings.cache_clear()
