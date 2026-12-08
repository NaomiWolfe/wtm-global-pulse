"""City+country → GeoJSON ``[lng, lat]`` via Nominatim with a Mongo cache.

The cache is load-bearing: Nominatim's 1 req/s policy means a full re-geocode
of all ambassadors would take tens of minutes. Don't bypass it.
"""

import logging
import re
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any, Protocol, cast

from geopy.exc import GeopyError
from geopy.extra.rate_limiter import RateLimiter
from geopy.geocoders import Nominatim
from pymongo.database import Database

logger = logging.getLogger(__name__)


class _GeopyLocation(Protocol):
    longitude: float
    latitude: float


class Geocoder:
    """Mongo-cached Nominatim geocoder. Returns coordinates in GeoJSON order."""

    def __init__(
            self,
            db: Database[dict[str, Any]],
            user_agent: str,
            cache_collection_name: str = "geocode_cache",
            min_delay_seconds: float = 1.1,
            geocode_fn: Callable[[str], _GeopyLocation | None] | None = None,
    ) -> None:
        self._cache = db[cache_collection_name]
        self._geocode = geocode_fn or RateLimiter(
            Nominatim(user_agent=user_agent).geocode,
            min_delay_seconds=min_delay_seconds
        )

    def __call__(
            self, city: str | None, country: str, state: str | None = None
    ) -> list[float] | None:
        """Call the instance directly: coords = geocoder("Paris", "France")

        ``state`` (Advocu ``cityState``) is tried first when present, so duplicate
        city names resolve to the right place.
        """
        if not (key := _cache_key(city, country, state)):
            return None

        if (cached := self._cache.find_one({"_id": key})) and "coordinates" in cached:
            return cast(list[float], cached["coordinates"])

        for query in _query_fallbacks(city, country, state):
            try:
                if location := self._geocode(query):
                    coords = [location.longitude, location.latitude]
                    self._cache.update_one(
                        {"_id": key},
                        {"$set": {"coordinates": coords, "cached_at": datetime.now(UTC)}},
                        upsert=True,
                    )
                    return coords

                logger.info("nominatim miss for %r", query)
            except GeopyError as exc:
                logger.warning(
                    "nominatim error for %r: %s: %s", query, type(exc).__name__, exc
                )

        return None


def _query_fallbacks(city: str | None, country: str, state: str | None = None) -> list[str]:
    """Yield Nominatim queries from most-specific to country-only, deduped."""
    simplified = re.sub(r"\s*\([^)]*\)", "", country).strip()

    candidates = [
        f"{city}, {state}, {simplified or country}" if city and state else "",
        f"{city}, {country}" if city else country,
        f"{city}, {simplified}" if city and simplified else simplified,
        simplified,
    ]
    return list(dict.fromkeys(c for c in candidates if c))


def _cache_key(city: str | None, country: str, state: str | None = None) -> str | None:
    """``city|country``, or ``city|state|country`` when a state is known.

    Records without a state keep their existing keys, so no mass re-geocode.
    """
    if not (country_norm := _norm(country)):
        return None
    if state_norm := _norm(state):
        return f"{_norm(city)}|{state_norm}|{country_norm}"
    return f"{_norm(city)}|{country_norm}"


def _norm(s: Any) -> str:
    return " ".join(s.lower().split()) if isinstance(s, str) else ""
