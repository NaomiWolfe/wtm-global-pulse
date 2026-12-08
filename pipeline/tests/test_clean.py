from datetime import UTC, datetime, timedelta

import pytest
from pydantic import ValidationError

from pipeline.clean import _normalise_url, clean_member
from pipeline.sources.advocu import Member


def _raw(**overrides) -> dict:
    base = {
        "userId": "u-1",
        "memberSince": "2024-01-01T00:00:00Z",
        "data": {
            "firstName": "Jane",
            "lastName": "Doe",
            "email": "jane@example.com",
            "bio": "<p>Builder &amp; speaker</p>",
            "bio_plain_text": "Builder & speaker",
            "country": "Nigeria",
            "city": "Lagos",
            "technicalSkills": ["Cloud", "AI", "Cloud"],
            "socials": {
                "linkedin": "linkedin.com/in/jane?utm_source=advocu&keep=1",
                "twitter": "https://x.com/jane",
                "github": "  ",
            },
        },
        "tags": ["Technovation WTM", "Ambassador Map"],
    }
    base.update(overrides)
    return base


def _member(**overrides) -> Member:
    return Member.model_validate(_raw(**overrides))


def test_happy_path_produces_ambassador():
    amb = clean_member(_member())
    assert amb is not None
    assert amb.id == "u-1"
    assert amb.name == "Jane Doe"
    assert amb.photo_url is None  # no avatar enrichment in the base fixture
    assert amb.is_active is True
    assert amb.location.country == "Nigeria"
    assert amb.location.city == "Lagos"
    assert amb.location.coordinates is None  # geocode stage fills this in


def test_avatar_populates_photo_url():
    amb = clean_member(_member(avatar="https://cdn.advocu.test/jane.jpg"))
    assert amb is not None
    assert amb.photo_url == "https://cdn.advocu.test/jane.jpg"


def test_avatar_is_normalised_through_normalise_url():
    amb = clean_member(_member(avatar="cdn.advocu.test/jane.jpg?utm_source=advocu"))
    assert amb is not None
    assert amb.photo_url == "https://cdn.advocu.test/jane.jpg"


def test_missing_avatar_leaves_photo_url_none():
    amb = clean_member(_member(avatar=None))
    assert amb is not None
    assert amb.photo_url is None


def test_expertise_dedupes_preserving_order():
    amb = clean_member(_member())
    assert amb is not None
    assert amb.expertise == ["Cloud", "AI"]


def test_bio_prefers_plain_text_over_html():
    amb = clean_member(_member())
    assert amb is not None
    assert amb.bio == "Builder & speaker"


def test_bio_falls_back_to_stripped_html():
    raw = _raw()
    raw["data"]["bio_plain_text"] = None
    amb = clean_member(Member.model_validate(raw))
    assert amb is not None
    assert amb.bio == "Builder & speaker"


def test_missing_required_field_rejected_at_adapter():
    raw = _raw()
    del raw["data"]["email"]
    with pytest.raises(ValidationError):
        Member.model_validate(raw)


def test_offboarded_member_dropped():
    yesterday = (datetime.now(UTC) - timedelta(days=1)).isoformat()
    assert clean_member(_member(offboardDate=yesterday)) is None


def test_future_offboard_date_is_still_active():
    tomorrow = (datetime.now(UTC) + timedelta(days=1)).isoformat()
    amb = clean_member(_member(offboardDate=tomorrow))
    assert amb is not None


def test_social_normalisation_strips_utm_and_adds_https():
    amb = clean_member(_member())
    assert amb is not None
    assert amb.social.linkedin == "https://linkedin.com/in/jane?keep=1"
    assert amb.social.twitter == "https://x.com/jane"
    assert amb.social.github is None


def test_normalise_url_handles_empty_input():
    assert _normalise_url(None) is None
    assert _normalise_url("") is None
    assert _normalise_url("   ") is None


def test_dump_by_alias_emits_underscore_id():
    amb = clean_member(_member())
    assert amb is not None
    doc = amb.model_dump(by_alias=True)
    assert doc["_id"] == "u-1"
    assert "id" not in doc


def test_member_without_map_opt_in_dropped():
    assert clean_member(_member(tags=["Technovation WTM"])) is None


def test_map_opt_in_without_onboarded_tag_dropped():
    assert clean_member(_member(tags=["Ambassador Map"])) is None


def test_offboarded_member_with_map_opt_in_dropped():
    yesterday = datetime.now(UTC) - timedelta(days=1)
    member = _member(tags=["Technovation WTM", "Ambassador Map"], offboardDate=yesterday)
    assert clean_member(member) is None


def test_city_state_flows_into_location_state():
    raw = _raw()
    raw["data"] = {**raw["data"], "city": "Brunswick", "cityState": " Georgia ",
                   "country": "United States of America"}
    amb = clean_member(Member.model_validate(raw))
    assert amb is not None
    assert amb.location.state == "Georgia"


def test_missing_or_blank_city_state_is_none():
    assert clean_member(_member()).location.state is None
    raw = _raw()
    raw["data"] = {**raw["data"], "cityState": "   "}
    assert clean_member(Member.model_validate(raw)).location.state is None
