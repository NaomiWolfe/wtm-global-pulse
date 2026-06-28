from .conftest import ambassador_doc


def test_search_no_params_returns_page(make_client):
    client = make_client([ambassador_doc("a-1")])
    body = client.get("/search").json()
    assert body["total"] == 1
    assert body["items"][0]["_id"] == "a-1"


def test_search_accepts_all_filters(make_client):
    client = make_client([ambassador_doc("a-1")])
    resp = client.get(
        "/search",
        params={"q": "cloud", "expertise": "Cloud,AI", "country": "Nigeria", "city": "Lagos"},
    )
    assert resp.status_code == 200


def test_search_rejects_bad_pagination(make_client):
    client = make_client([])
    assert client.get("/search", params={"page": 0}).status_code == 422
    assert client.get("/search", params={"limit": 101}).status_code == 422


def test_search_never_exposes_email(make_client):
    client = make_client([ambassador_doc("a-1")])
    body = client.get("/search", params={"q": "builder"}).json()
    assert "email" not in body["items"][0]
