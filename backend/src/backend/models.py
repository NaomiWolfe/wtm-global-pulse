"""API response models.

``AmbassadorOut`` deliberately omits ``email`` — the Mongo document stores it,
but it is PII and must never reach a public API response. Declaring it absent
here (and via ``response_model``) is the type-level enforcement of that rule.
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class Coordinates(BaseModel):
    type: str = "Point"
    coordinates: list[float]  # [lng, lat] — GeoJSON order


class Location(BaseModel):
    city: str | None = None
    country: str
    coordinates: Coordinates | None = None


class Social(BaseModel):
    linkedin: str | None = None
    twitter: str | None = None
    github: str | None = None


class AmbassadorOut(BaseModel):
    """Public ambassador shape. No ``email`` — see module docstring."""

    model_config = ConfigDict(populate_by_name=True)

    name: str
    photo_url: str | None = None
    bio: str = ""
    location: Location
    expertise: list[str] = Field(default_factory=list)
    social: Social = Field(default_factory=Social)


class AmbassadorPage(BaseModel):
    """One page of ambassadors plus the pagination cursor state."""

    items: list[AmbassadorOut]
    page: int
    limit: int
    total: int
