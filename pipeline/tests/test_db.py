import logging

import mongomock
import pytest

from pipeline.db import (
    delete_missing,
    ensure_indexes,
    upsert_ambassador,
    upsert_raw_member,
)


@pytest.fixture
def db():
    return mongomock.MongoClient().wtm_pulse


def test_ensure_indexes_creates_the_indexes_the_backend_queries_need(db):
    ensure_indexes(db, "ambassadors")
    info = db["ambassadors"].index_information()
    assert {"loc_2dsphere", "name_bio_text", "country_asc", "city_asc",
            "expertise_asc", "active_asc"} <= set(info)


def test_upsert_ambassador_on_same_id_updates_not_duplicates(db):
    upsert_ambassador(db, "ambassadors", {"_id": "u1", "name": "Jane", "bio": "old"})
    upsert_ambassador(db, "ambassadors", {"_id": "u1", "name": "Jane", "bio": "new"})

    docs = list(db["ambassadors"].find())
    assert len(docs) == 1
    assert docs[0]["bio"] == "new"


def test_upsert_raw_member_skips_when_user_id_missing(db, caplog):
    with caplog.at_level(logging.WARNING):
        upsert_raw_member(db, "raw_members", {"data": {"x": 1}})  # no userId
    assert db["raw_members"].count_documents({}) == 0
    assert "missing userId" in caplog.text


def test_upsert_raw_member_wraps_payload_under_id(db):
    upsert_raw_member(db, "raw_members", {"userId": "u1", "data": {"x": 1}})
    doc = db["raw_members"].find_one({"_id": "u1"})
    assert doc["payload"] == {"userId": "u1", "data": {"x": 1}}


def test_delete_missing_removes_only_unseen_and_returns_count(db):
    db["ambassadors"].insert_many(
        [{"_id": "keep"}, {"_id": "drop1"}, {"_id": "drop2"}]
    )

    deleted = delete_missing(db, "ambassadors", {"keep"})

    assert deleted == 2
    assert {d["_id"] for d in db["ambassadors"].find()} == {"keep"}


def test_delete_missing_empty_seen_set_wipes_collection(db):
    db["ambassadors"].insert_many([{"_id": "a"}, {"_id": "b"}])
    assert delete_missing(db, "ambassadors", set()) == 2
    assert db["ambassadors"].count_documents({}) == 0
