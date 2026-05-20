from .conftest import ambassador_doc


def test_nearby_returns_list(make_client):
    client = make_client([ambassador_doc("a-1"), ambassador_doc("a-2")])
    body = client.get("/nearby", params={"lat": 6.5, "lng": 3.4}).json()
    assert [item["_id"] for item in body] == ["a-1", "a-2"]


def test_nearby_requires_lat_and_lng(make_client):
    client = make_client([])
    assert client.get("/nearby", params={"lng": 3.4}).status_code == 422
    assert client.get("/nearby", params={"lat": 6.5}).status_code == 422


def test_nearby_rejects_out_of_range_coords(make_client):
    client = make_client([])
    assert client.get("/nearby", params={"lat": 200, "lng": 3.4}).status_code == 422
    assert client.get("/nearby", params={"lat": 6.5, "lng": 999}).status_code == 422


def test_nearby_rejects_non_positive_radius(make_client):
    client = make_client([])
    resp = client.get("/nearby", params={"lat": 6.5, "lng": 3.4, "radius_km": 0})
    assert resp.status_code == 422


def test_nearby_never_exposes_email(make_client):
    client = make_client([ambassador_doc("a-1")])
    body = client.get("/nearby", params={"lat": 6.5, "lng": 3.4}).json()
    assert "email" not in body[0]
