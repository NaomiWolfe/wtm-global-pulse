from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Coordinates(BaseModel):
    type: Literal["Point"] = "Point"
    coordinates: tuple[float, float]  # [lng, lat] — GeoJSON order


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

    id: str = Field(alias="_id")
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
