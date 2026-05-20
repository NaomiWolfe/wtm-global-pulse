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


class Ambassador(BaseModel):
    """Mongo document shape. ``id`` maps to ``_id`` on dump."""

    model_config = ConfigDict(populate_by_name=True)

    id: str = Field(alias="_id")
    name: str
    email: str
    photo_url: str | None = None
    bio: str = ""
    location: Location
    expertise: list[str] = Field(default_factory=list)
    social: Social = Field(default_factory=Social)
    advocu_profile_url: str | None = None
    last_synced: datetime
    is_active: bool = True
