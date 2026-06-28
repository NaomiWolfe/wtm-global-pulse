"""Test fixtures.

Unit tests never touch a real database. ``FakeCollection`` stands in for the
Mongo collection: it applies pagination (`skip`/`limit`) and `sort` so the
page-wrapper maths and ordering can be checked, but it does NOT interpret Mongo
filter operators — `$regex` / `$near` semantics are an integration concern, out
of unit scope.

The fake deliberately ignores the `email` projection and returns documents
with `email` intact, so router tests genuinely prove that `AmbassadorOut` /
`response_model` is what keeps PII out of responses.
"""

import os

# `Settings` requires MONGODB_URI; the app reads it at import time. Provide a
# dummy before importing anything under `backend` — no real connection is made
# (the collection dependency is overridden in every test).
os.environ.setdefault("MONGODB_URI", "mongodb://localhost:27017")

from collections.abc import Callable  # noqa: E402
from typing import Any  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from backend.db import get_ambassadors  # noqa: E402
from backend.main import app  # noqa: E402


class FakeCursor:
    def __init__(self, docs: list[dict[str, Any]]) -> None:
        self._docs = docs

    async def to_list(self, length: int | None = None) -> list[dict[str, Any]]:
        return list(self._docs[:length]) if length else list(self._docs)


class FakeCollection:
    """Minimal async stand-in for an ambassadors collection."""

    def __init__(self, docs: list[dict[str, Any]]) -> None:
        self.docs = docs

    def find(
        self,
        mongo_filter: dict[str, Any] | None = None,
        projection: dict[str, int] | None = None,
        skip: int = 0,
        limit: int = 0,
        sort: list[tuple[str, int]] | None = None,
    ) -> FakeCursor:
        docs = list(self.docs)
        if sort:
            for field, direction in reversed(sort):
                docs.sort(key=lambda d, f=field: d.get(f), reverse=direction < 0)
        page = docs[skip:]
        if limit:
            page = page[:limit]
        return FakeCursor(page)

    async def count_documents(self, mongo_filter: dict[str, Any] | None = None) -> int:
        return len(self.docs)


def ambassador_doc(doc_id: str = "a-1", **overrides: Any) -> dict[str, Any]:
    """A full ambassador document — including ``email`` (PII) to test exclusion."""
    doc: dict[str, Any] = {
        "_id": doc_id,
        "name": "Jane Doe",
        "email": "jane@example.com",  # PII — must never appear in any response
        "photo_url": None,
        "bio": "Builder and speaker",
        "location": {
            "city": "Lagos",
            "country": "Nigeria",
            "coordinates": {"type": "Point", "coordinates": [3.3792, 6.5244]},
        },
        "expertise": ["Cloud", "AI"],
        "social": {"linkedin": None, "twitter": None, "github": None},
        "advocu_profile_url": None,
        "last_synced": "2026-05-20T00:00:00Z",
        "is_active": True,
    }
    doc.update(overrides)
    return doc


@pytest.fixture
def make_client() -> Callable[[list[dict[str, Any]]], TestClient]:
    """Return a factory that builds a TestClient backed by canned documents."""

    def _make(docs: list[dict[str, Any]]) -> TestClient:
        app.dependency_overrides[get_ambassadors] = lambda: FakeCollection(docs)
        return TestClient(app)

    yield _make
    app.dependency_overrides.clear()
