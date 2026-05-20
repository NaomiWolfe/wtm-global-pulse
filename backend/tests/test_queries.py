from backend.queries import build_filters, build_nearby_filter


def test_build_filters_default_is_active_only():
    assert build_filters() == {"is_active": True}


def test_build_filters_q_adds_text_search():
    f = build_filters(q="cloud native")
    assert f["$text"] == {"$search": "cloud native"}
    assert f["is_active"] is True


def test_build_filters_expertise_splits_and_strips():
    f = build_filters(expertise=" Cloud , AI ,, ")
    assert f["expertise"] == {"$in": ["Cloud", "AI"]}


def test_build_filters_expertise_all_blank_is_omitted():
    f = build_filters(expertise="  ,  , ")
    assert "expertise" not in f


def test_build_filters_country_and_city():
    f = build_filters(country="Nigeria", city="Lagos")
    assert f["location.country"] == "Nigeria"
    assert f["location.city"] == "Lagos"


def test_build_filters_all_combined():
    f = build_filters(q="ai", expertise="Cloud", country="Kenya", city="Nairobi")
    assert set(f) == {"is_active", "$text", "expertise", "location.country", "location.city"}


def test_build_nearby_filter_uses_lng_lat_order():
    f = build_nearby_filter(lat=6.5244, lng=3.3792, radius_km=100)
    point = f["location.coordinates"]["$near"]["$geometry"]
    # GeoJSON order is [lng, lat] — NOT [lat, lng]
    assert point["coordinates"] == [3.3792, 6.5244]
    assert f["is_active"] is True


def test_build_nearby_filter_converts_km_to_metres():
    f = build_nearby_filter(lat=0.0, lng=0.0, radius_km=100)
    assert f["location.coordinates"]["$near"]["$maxDistance"] == 100_000
