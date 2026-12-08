import logging
import sys
import time
from collections.abc import Iterable, Iterator, Mapping
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Any

from pymongo.database import Database

from .clean import clean_member
from .db import (
    delete_missing,
    ensure_indexes,
    mongo_connection,
    upsert_ambassador,
    upsert_raw_member,
)
from .geocode import Geocoder
from .location_overrides import LOCATION_OVERRIDES
from .models.ambassador import Ambassador, Coordinates
from .settings import Settings, get_settings
from .sources.advocu import Member, iter_member_profiles

logger = logging.getLogger(__name__)

# Fallback coordinate for ambassadors whose city+country didn't resolve via Nominatim.
# Null Island ([0, 0], GeoJSON lng/lat order), clearly off-the-map so unresolved
# records are spottable, while still being a valid 2dsphere-indexable point.
DEFAULT_COORDINATES: list[float] = [0.0, 0.0]


@dataclass
class RunStats:
    fetched: int = 0
    upserted: int = 0
    skipped_clean: int = 0
    skipped_geocode: int = 0
    overridden: int = 0
    with_state: int = 0
    deleted: int = 0
    succeeded: bool = False


@contextmanager
def pipeline_run_stats() -> Iterator[RunStats]:
    """Time the run and log the summary, even when the body raises."""
    stats = RunStats()
    started = time.monotonic()
    stats.succeeded = False
    try:
        yield stats
        stats.succeeded = True
    finally:
        status = "complete" if stats.succeeded else "failed"
        duration = time.monotonic() - started
        logger.info(
            "pipeline %s in %.1fs: fetched=%d upserted=%d "
            "skipped_clean=%d skipped_geocode=%d overridden=%d with_state=%d deleted=%d",
            status,
            duration,
            stats.fetched,
            stats.upserted,
            stats.skipped_clean,
            stats.skipped_geocode,
            stats.overridden,
            stats.with_state,
            stats.deleted,
        )


def main() -> None:
    settings = get_settings()
    logging.basicConfig(
        level=settings.log_level,
        format="%(asctime)s %(levelname)s %(name)s — %(message)s",
    )
    # geopy's RateLimiter logs every transient Nominatim timeout as a WARNING with a
    # full traceback before retrying/swallowing it. These are handled (see geocode.py)
    # and just noise, so quiet them to ERROR.
    logging.getLogger("geopy").setLevel(logging.ERROR)
    try:
        _run(settings)
    except Exception:
        logger.exception("pipeline run failed")
        sys.exit(1)


def _run(settings: Settings) -> None:
    with mongo_connection(settings.mongodb_uri, settings.mongodb_db) as db:
        ensure_indexes(db, settings.mongodb_ambassadors_collection)
        geocoder = Geocoder(
            db,
            user_agent=settings.nominatim_user_agent,
            cache_collection_name=settings.mongodb_geocode_cache_collection,
            min_delay_seconds=settings.nominatim_min_delay_seconds,
        )

        with pipeline_run_stats() as stats:
            seen_ids: set[str] = set()

            cleaned = _cleaned(iter_member_profiles(settings), db, settings, stats)
            located = _located(cleaned, geocoder, stats)

            for ambassador in located:
                doc = ambassador.model_dump(by_alias=True)
                upsert_ambassador(db, settings.mongodb_ambassadors_collection, doc)
                seen_ids.add(ambassador.id)
                stats.upserted += 1

            if not seen_ids:
                logger.error(
                    "0 ambassadors survived fetch+clean; refusing to prune "
                    "(would wipe the collection); inspect the upstream response"
                )
                return

            stats.deleted = delete_missing(
                db, settings.mongodb_ambassadors_collection, seen_ids
            )


def _cleaned(
        members: Iterable[Member],
        db: Database[dict[str, Any]],
        settings: Settings,
        stats: RunStats,
) -> Iterator[Ambassador]:
    """Stash raw payloads (if enabled), then yield only the cleanable members."""
    for member in members:
        stats.fetched += 1
        if settings.store_raw_payloads:
            upsert_raw_member(
                db, settings.mongodb_raw_members_collection, member.model_dump()
            )
        ambassador = clean_member(member)
        if ambassador is None:
            stats.skipped_clean += 1
            continue
        yield ambassador


def _located(
        ambassadors: Iterable[Ambassador],
        geocoder: Geocoder,
        stats: RunStats,
        overrides: Mapping[str, list[float]] = LOCATION_OVERRIDES,
) -> Iterator[Ambassador]:
    """Attach coordinates, falling back to DEFAULT_COORDINATES on geocode miss.

    Hand-checked ``overrides`` (keyed by userId) win over Nominatim, for city names
    that exist in more than one place. See ``location_overrides.py``.
    """
    for ambassador in ambassadors:
        if (override := overrides.get(ambassador.id)) is not None:
            stats.overridden += 1
            ambassador.location.coordinates = Coordinates(coordinates=list(override))
            yield ambassador
            continue

        location = ambassador.location
        if location.state:
            stats.with_state += 1
        coords = geocoder(location.city, location.country, location.state)
        if coords is None:
            stats.skipped_geocode += 1
            logger.warning(
                "no coordinates for userId=%s (%s, %s) — using DEFAULT_COORDINATES",
                ambassador.id,
                ambassador.location.city,
                ambassador.location.country,
            )
            coords = DEFAULT_COORDINATES
        ambassador.location.coordinates = Coordinates(coordinates=coords)
        yield ambassador
