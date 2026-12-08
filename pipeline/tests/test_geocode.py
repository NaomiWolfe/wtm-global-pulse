from datetime import UTC, datetime
from types import SimpleNamespace

import pytest

from pipeline.geocode import Geocoder, _cache_key, _query_fallbacks


class FakeCollection:
    def __init__(self):
        self.docs: dict[str, dict] = {}

    def find_one(self, query):
        return self.docs.get(query["_id"])

    def update_one(self, query, update, upsert=False):
        doc = self.docs.setdefault(query["_id"], {"_id": query["_id"]})
        doc.update(update["$set"])


class FakeDB:
    def __init__(self):
        self.collections: dict[str, FakeCollection] = {}

    def __getitem__(self, name):
        return self.collections.setdefault(name, FakeCollection())


def test_cache_hit_does_not_call_nominatim():
    db = FakeDB()
    db["geocode_cache"].docs["lagos|nigeria"] = {
        "_id": "lagos|nigeria",
        "coordinates": [3.3792, 6.5244],
        "cached_at": datetime.now(UTC),
    }
    calls = []

    def boom(query):
        calls.append(query)
        raise AssertionError("should not be called on cache hit")

    geocoder = Geocoder(db, user_agent="test", geocode_fn=boom)
    coords = geocoder("Lagos", "Nigeria")
    assert coords == [3.3792, 6.5244]
    assert calls == []


def test_cache_miss_stores_lng_lat_order():
    db = FakeDB()
    location = SimpleNamespace(longitude=2.3522, latitude=48.8566)  # Paris

    geocoder = Geocoder(db, user_agent="test", geocode_fn=lambda _: location)
    coords = geocoder("Paris", "France")
    assert coords == [2.3522, 48.8566]
    # cache write must preserve [lng, lat] (NOT [lat, lng] — coord flip regression guard)
    cached = db["geocode_cache"].docs["paris|france"]
    assert cached["coordinates"] == [2.3522, 48.8566]
    assert "cached_at" in cached


def test_nominatim_miss_does_not_cache():
    db = FakeDB()
    geocoder = Geocoder(db, user_agent="test", geocode_fn=lambda _: None)
    assert geocoder("Atlantis", "Nowhere") is None
    assert db["geocode_cache"].docs == {}


def test_geocode_handles_no_country():
    db = FakeDB()
    geocoder = Geocoder(db, user_agent="test", geocode_fn=lambda _: None)
    assert geocoder("Lagos", "") is None


@pytest.mark.parametrize(
    "city,country,expected",
    [
        ("Lagos", "Nigeria", "lagos|nigeria"),
        ("São Paulo", "Brazil", "são paulo|brazil"),
        (None, "France", "|france"),
        ("  Mexico  City ", "Mexico", "mexico city|mexico"),
    ],
)
def test_cache_key_normalisation(city, country, expected):
    assert _cache_key(city, country) == expected


def test_fallback_strips_parenthetical_country():
    """`La Paz, Bolivia (Plurinational State of)` misses; retry with `Bolivia` should hit."""
    db = FakeDB()
    la_paz = SimpleNamespace(longitude=-68.1193, latitude=-16.4897)

    def fake_geocode(query: str):
        return la_paz if query == "La Paz, Bolivia" else None

    geocoder = Geocoder(db, user_agent="test", geocode_fn=fake_geocode)
    coords = geocoder("La Paz", "Bolivia (Plurinational State of)")
    assert coords == [-68.1193, -16.4897]
    # cached under the ORIGINAL key so next run is a single cache hit
    cached = db["geocode_cache"].docs["la paz|bolivia (plurinational state of)"]
    assert cached["coordinates"] == [-68.1193, -16.4897]


def test_fallback_to_country_centroid_when_city_unresolvable():
    """If neither city+country nor city+simplified resolve, fall back to country alone."""
    db = FakeDB()
    bolivia = SimpleNamespace(longitude=-64.0, latitude=-17.0)

    def fake_geocode(query: str):
        return bolivia if query == "Bolivia" else None

    geocoder = Geocoder(db, user_agent="test", geocode_fn=fake_geocode)
    coords = geocoder("Made Up Town", "Bolivia (Plurinational State of)")
    assert coords == [-64.0, -17.0]


def test_full_miss_still_does_not_cache():
    """Regression: all fallbacks miss → no cache entry."""
    db = FakeDB()
    geocoder = Geocoder(db, user_agent="test", geocode_fn=lambda _: None)
    assert geocoder("Atlantis", "Nowhere (Republic of)") is None
    assert db["geocode_cache"].docs == {}


def test_query_fallbacks_dedupes_when_country_has_no_parenthetical():
    """`Lagos, Nigeria` and `Lagos, Nigeria` are identical — yield once, plus `Nigeria`."""
    assert list(_query_fallbacks("Lagos", "Nigeria")) == ["Lagos, Nigeria", "Nigeria"]


def test_state_is_queried_first_and_cached_under_its_own_key():
    """Brunswick, Georgia must not reuse the Brunswick (Virginia) cache entry."""
    db = FakeDB()
    db["geocode_cache"].docs["brunswick|united states of america"] = {
        "_id": "brunswick|united states of america",
        "coordinates": [-77.8670883, 36.7788996],  # Brunswick County, Virginia
    }
    queries = []
    georgia = SimpleNamespace(longitude=-81.4914894, latitude=31.1499528)

    def fake_geocode(query: str):
        queries.append(query)
        return georgia if query == "Brunswick, Georgia, United States of America" else None

    geocoder = Geocoder(db, user_agent="test", geocode_fn=fake_geocode)
    coords = geocoder("Brunswick", "United States of America", "Georgia")
    assert coords == [-81.4914894, 31.1499528]
    assert queries == ["Brunswick, Georgia, United States of America"]
    assert "brunswick|georgia|united states of america" in db["geocode_cache"].docs


def test_no_state_keeps_existing_cache_key_and_queries():
    assert _cache_key("Lagos", "Nigeria", None) == "lagos|nigeria"
    assert _cache_key("Lagos", "Nigeria", "  ") == "lagos|nigeria"
    assert list(_query_fallbacks("Lagos", "Nigeria")) == ["Lagos, Nigeria", "Nigeria"]


def test_state_query_uses_simplified_country():
    assert _query_fallbacks("La Paz", "Bolivia (Plurinational State of)", "La Paz")[0] == (
        "La Paz, La Paz, Bolivia"
    )
