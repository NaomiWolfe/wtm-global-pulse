import logging
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

import certifi
from pymongo import ASCENDING, GEOSPHERE, TEXT, MongoClient
from pymongo.database import Database

logger = logging.getLogger(__name__)


@contextmanager
def mongo_connection(uri: str, db_name: str) -> Iterator[Database[dict[str, Any]]]:
    client: MongoClient[dict[str, Any]] = MongoClient(uri, tls=True, tlsCAFile=certifi.where())
    try:
        yield client[db_name]
    finally:
        client.close()


def ensure_indexes(db: Database[dict[str, Any]], ambassadors_collection: str) -> None:
    """Idempotently create the indexes required by the backend's queries."""
    ambassadors = db[ambassadors_collection]
    ambassadors.create_index([("location.coordinates", GEOSPHERE)], name="loc_2dsphere")
    ambassadors.create_index([("name", TEXT), ("bio", TEXT)], name="name_bio_text")
    ambassadors.create_index([("location.country", ASCENDING)], name="country_asc")
    ambassadors.create_index([("location.city", ASCENDING)], name="city_asc")
    ambassadors.create_index([("expertise", ASCENDING)], name="expertise_asc")
    ambassadors.create_index([("is_active", ASCENDING)], name="active_asc")


def upsert_ambassador(
    db: Database[dict[str, Any]], ambassadors_collection: str, doc: dict[str, Any]
) -> None:
    """Replace-upsert on ``_id`` (= Advocu userId)."""
    db[ambassadors_collection].replace_one({"_id": doc["_id"]}, doc, upsert=True)


def upsert_raw_member(
    db: Database[dict[str, Any]], raw_members_collection: str, raw: dict[str, Any]
) -> None:
    """Upsert the raw Advocu payload, keyed by userId, for debugging."""
    user_id = raw.get("userId")
    if not user_id:
        logger.warning("raw payload missing userId — skipping raw upsert")
        return
    doc = {"_id": user_id, "payload": raw}
    db[raw_members_collection].replace_one({"_id": user_id}, doc, upsert=True)


def delete_missing(
    db: Database[dict[str, Any]], ambassadors_collection: str, seen_ids: set[str]
) -> int:
    """Hard-delete ambassadors not present in this run. Returns delete count."""
    result = db[ambassadors_collection].delete_many({"_id": {"$nin": list(seen_ids)}})
    return result.deleted_count
