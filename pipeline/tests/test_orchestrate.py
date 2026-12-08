import logging
from contextlib import contextmanager
from datetime import UTC, datetime

import pytest

from pipeline import orchestrate
from pipeline.models.ambassador import Ambassador, Location
from pipeline.orchestrate import (
    DEFAULT_COORDINATES,
    RunStats,
    _cleaned,
    _located,
    _run,
    main,
    pipeline_run_stats,
)
from pipeline.settings import Settings
from pipeline.sources.advocu import Member


def _settings(**overrides) -> Settings:
    base = {
        "advocu_token_url": "https://auth.advocu.test/token",
        "advocu_client_id": "cid",
        "advocu_client_secret": "secret",
        "mongodb_uri": "mongodb://localhost:27017",
    }
    return Settings(_env_file=None, **{**base, **overrides})  # type: ignore[call-arg]


def _member(user_id: str) -> Member:
    return Member.model_validate(
        {
            "userId": user_id,
            "data": {
                "firstName": "First",
                "lastName": "Last",
                "email": f"{user_id}@example.test",
                "country": "Nigeria",
                "city": "Lagos",
            },
        }
    )


def _ambassador(ambassador_id: str, city: str | None = "Lagos") -> Ambassador:
    return Ambassador(
        _id=ambassador_id,
        name="First Last",
        location=Location(city=city, country="Nigeria"),
        last_synced=datetime.now(UTC),
    )


def test_run_stats_logs_complete_on_success(caplog):
    with caplog.at_level(logging.INFO), pipeline_run_stats() as stats:
        stats.fetched = 5
        stats.upserted = 4
    assert "pipeline complete in" in caplog.text
    assert "fetched=5 upserted=4" in caplog.text
    assert stats.succeeded is True


def test_run_stats_logs_failed_and_reraises(caplog):
    with (
        caplog.at_level(logging.INFO),
        pytest.raises(ValueError),
        pipeline_run_stats() as stats,
    ):
        stats.fetched = 1
        raise ValueError("boom")
    assert "pipeline failed in" in caplog.text
    assert stats.succeeded is False


def test_cleaned_yields_only_cleanable_and_counts(monkeypatch):
    mapping = {"a": _ambassador("a"), "b": None, "c": _ambassador("c")}
    monkeypatch.setattr(orchestrate, "clean_member", lambda m: mapping[m.userId])

    stats = RunStats()
    settings = _settings(store_raw_payloads=False)
    members = [_member("a"), _member("b"), _member("c")]
    result = list(_cleaned(members, db=object(), settings=settings, stats=stats))

    assert [a.id for a in result] == ["a", "c"]
    assert stats.fetched == 3
    assert stats.skipped_clean == 1


def test_cleaned_stores_raw_when_enabled(monkeypatch):
    monkeypatch.setattr(orchestrate, "clean_member", lambda m: _ambassador(m.userId))
    raw_calls: list[dict] = []
    monkeypatch.setattr(
        orchestrate, "upsert_raw_member", lambda db, coll, raw: raw_calls.append(raw)
    )

    stats = RunStats()
    settings = _settings(store_raw_payloads=True)
    list(_cleaned([_member("a")], db=object(), settings=settings, stats=stats))
    assert len(raw_calls) == 1
    assert raw_calls[0]["userId"] == "a"


def test_cleaned_skips_raw_when_disabled(monkeypatch):
    monkeypatch.setattr(orchestrate, "clean_member", lambda m: _ambassador(m.userId))
    called = False

    def _fail(*args, **kwargs):
        nonlocal called
        called = True

    monkeypatch.setattr(orchestrate, "upsert_raw_member", _fail)
    settings = _settings(store_raw_payloads=False)
    list(_cleaned([_member("a")], db=object(), settings=settings, stats=RunStats()))
    assert called is False


def test_located_falls_back_to_default_and_still_yields(caplog):
    stats = RunStats()
    geocoder = lambda city, country, state=None: None  # noqa: E731
    with caplog.at_level(logging.WARNING):
        result = list(_located([_ambassador("a")], geocoder, stats))
    assert len(result) == 1
    assert result[0].location.coordinates.coordinates == DEFAULT_COORDINATES
    assert stats.skipped_geocode == 1
    assert "DEFAULT_COORDINATES" in caplog.text


def test_located_uses_override_without_calling_geocoder():
    stats = RunStats()

    def boom(city, country, state=None):
        raise AssertionError("geocoder should not be called for an overridden userId")

    overrides = {"a": [-81.4914894, 31.1499528]}
    result = list(_located([_ambassador("a", city="Brunswick")], boom, stats, overrides))
    assert result[0].location.coordinates.coordinates == [-81.4914894, 31.1499528]
    assert stats.overridden == 1
    assert stats.skipped_geocode == 0


def test_located_override_only_moves_listed_userid():
    stats = RunStats()
    calls = []

    def geocoder(city, country, state=None):
        calls.append((city, country, state))
        return [-77.8670883, 36.7788996]

    overrides = {"a": [-81.4914894, 31.1499528]}
    ambassadors = [_ambassador("a", city="Brunswick"), _ambassador("b", city="Brunswick")]
    result = list(_located(ambassadors, geocoder, stats, overrides))
    assert result[0].location.coordinates.coordinates == [-81.4914894, 31.1499528]
    assert result[1].location.coordinates.coordinates == [-77.8670883, 36.7788996]
    assert calls == [("Brunswick", "Nigeria", None)]
    assert stats.overridden == 1


def test_located_passes_state_and_counts_it():
    stats = RunStats()
    calls = []

    def geocoder(city, country, state=None):
        calls.append((city, country, state))
        return [-81.4914894, 31.1499528]

    amb = _ambassador("a", city="Brunswick")
    amb.location.state = "Georgia"
    list(_located([amb, _ambassador("b")], geocoder, stats, overrides={}))
    assert calls[0] == ("Brunswick", "Nigeria", "Georgia")
    assert calls[1] == ("Lagos", "Nigeria", None)
    assert stats.with_state == 1


def test_location_overrides_are_valid_lng_lat():
    from pipeline.location_overrides import LOCATION_OVERRIDES

    for user_id, coords in LOCATION_OVERRIDES.items():
        assert user_id, "userId must not be empty"
        lng, lat = coords
        assert -180 <= lng <= 180 and -90 <= lat <= 90, user_id


class FakeDB:
    def __getitem__(self, name):
        return self


def _patch_run(monkeypatch, members, *, geocode=lambda c, k, s=None: [3.3792, 6.5244]):
    @contextmanager
    def fake_conn(uri, db_name):
        yield FakeDB()

    monkeypatch.setattr(orchestrate, "mongo_connection", fake_conn)
    monkeypatch.setattr(orchestrate, "ensure_indexes", lambda db, coll: None)
    monkeypatch.setattr(orchestrate, "Geocoder", lambda *a, **k: geocode)
    monkeypatch.setattr(orchestrate, "iter_member_profiles", lambda settings: members)
    monkeypatch.setattr(orchestrate, "clean_member", lambda m: _ambassador(m.userId))


def test_run_upserts_then_prunes(monkeypatch):
    _patch_run(monkeypatch, [_member("a"), _member("b")])
    upserted: list[str] = []
    monkeypatch.setattr(
        orchestrate, "upsert_ambassador", lambda db, coll, doc: upserted.append(doc["_id"])
    )
    prune_args: list[set] = []
    monkeypatch.setattr(
        orchestrate, "delete_missing", lambda db, coll, seen: prune_args.append(seen) or 0
    )

    _run(_settings(store_raw_payloads=False))

    assert set(upserted) == {"a", "b"}
    assert prune_args == [{"a", "b"}]


def test_run_refuses_to_prune_when_nothing_survives(monkeypatch, caplog):
    _patch_run(monkeypatch, [_member("a")])
    monkeypatch.setattr(orchestrate, "clean_member", lambda m: None)  # everything skipped
    monkeypatch.setattr(orchestrate, "upsert_ambassador", lambda db, coll, doc: None)

    pruned = False

    def _prune(*args, **kwargs):
        nonlocal pruned
        pruned = True
        return 0

    monkeypatch.setattr(orchestrate, "delete_missing", _prune)

    with caplog.at_level(logging.ERROR):
        _run(_settings(store_raw_payloads=False))

    assert pruned is False  # destructive prune must be skipped on empty result
    assert "refusing to prune" in caplog.text


def test_main_exits_nonzero_on_failure(monkeypatch, caplog):
    monkeypatch.setattr(orchestrate, "get_settings", _settings)
    monkeypatch.setattr(orchestrate.logging, "basicConfig", lambda **kwargs: None)

    def _boom(settings):
        raise RuntimeError("pipeline blew up")

    monkeypatch.setattr(orchestrate, "_run", _boom)

    with caplog.at_level(logging.ERROR), pytest.raises(SystemExit) as exc_info:
        main()

    assert exc_info.value.code == 1
    assert "pipeline run failed" in caplog.text
