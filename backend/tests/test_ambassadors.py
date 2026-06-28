from fastapi.testclient import TestClient

from backend.main import app

from .conftest import ambassador_doc


def test_health():
    resp = TestClient(app).get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_list_returns_page_envelope(make_client):
    client = make_client([ambassador_doc("a-1"), ambassador_doc("a-2")])
    body = client.get("/ambassadors").json()
    assert body["page"] == 1
    assert body["limit"] == 50
    assert body["total"] == 2
    assert [item["_id"] for item in body["items"]] == ["a-1", "a-2"]


def test_list_sorts_by_name(make_client):
    client = make_client([
        ambassador_doc("a-1", name="Carol"),
        ambassador_doc("a-2", name="Alice"),
        ambassador_doc("a-3", name="Bob"),
    ])
    body = client.get("/ambassadors").json()
    assert [item["name"] for item in body["items"]] == ["Alice", "Bob", "Carol"]


def test_list_pagination_applies_skip_and_limit(make_client):
    docs = [ambassador_doc(f"a-{i}") for i in range(5)]
    client = make_client(docs)
    body = client.get("/ambassadors", params={"page": 1, "limit": 2}).json()
    assert len(body["items"]) == 2
    assert body["total"] == 5  # total counts all matches, not just the page


def test_list_rejects_bad_pagination(make_client):
    client = make_client([])
    assert client.get("/ambassadors", params={"page": 0}).status_code == 422
    assert client.get("/ambassadors", params={"limit": 0}).status_code == 422
    assert client.get("/ambassadors", params={"limit": 101}).status_code == 422


def test_list_never_exposes_email(make_client):
    client = make_client([ambassador_doc("a-1")])
    body = client.get("/ambassadors").json()
    assert "email" not in body["items"][0]
