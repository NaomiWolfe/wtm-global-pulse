import re

from backend.queries import build_filters, build_nearby_filter


def test_build_filters_default_is_empty():
    assert build_filters() == {}


def test_build_filters_q_adds_substring_search():
    f = build_filters(q="cloud native")
    pattern = re.escape("cloud native")
    assert f["$or"] == [
        {"name": {"$regex": pattern, "$options": "i"}},
        {"bio": {"$regex": pattern, "$options": "i"}},
    ]


def test_build_filters_q_escapes_regex_metacharacters():
    f = build_filters(q="a.*b")
    assert f["$or"][0]["name"]["$regex"] == re.escape("a.*b")


def test_build_filters_expertise_splits_and_strips():
    f = build_filters(expertise=" Cloud , AI ,, ")
    assert f["expertise"] == {"$in": ["Cloud", "AI"]}


def test_build_filters_expertise_all_blank_is_omitted():
    f = build_filters(expertise="  ,  , ")
    assert "expertise" not in f


def test_build_filters_country_uses_in_operator():
    f = build_filters(country="Nigeria")
    assert f["location.country"] == {"$in": ["Nigeria"]}


def test_build_filters_country_splits_and_strips():
    f = build_filters(country=" Nigeria , Kenya ,, ")
    assert f["location.country"] == {"$in": ["Nigeria", "Kenya"]}


def test_build_filters_country_all_blank_is_omitted():
    f = build_filters(country="  ,  , ")
    assert "location.country" not in f


def test_build_filters_city():
    f = build_filters(city="Lagos")
    assert f["location.city"] == {'$options': 'i', '$regex': '^Lagos$'}


def test_build_filters_all_combined():
    f = build_filters(q="ai", expertise="Cloud", country="Kenya", city="Nairobi")
    assert set(f) == {"$or", "expertise", "location.country", "location.city"}


def test_build_nearby_filter_uses_lng_lat_order():
    f = build_nearby_filter(lat=6.5244, lng=3.3792, radius_km=100)
    point = f["location.coordinates"]["$near"]["$geometry"]
    # GeoJSON order is [lng, lat] — NOT [lat, lng]
    assert point["coordinates"] == [3.3792, 6.5244]


def test_build_nearby_filter_converts_km_to_metres():
    f = build_nearby_filter(lat=0.0, lng=0.0, radius_km=100)
    assert f["location.coordinates"]["$near"]["$maxDistance"] == 100_000
