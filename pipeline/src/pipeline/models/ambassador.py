from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Coordinates(BaseModel):
    type: str = "Point"
    coordinates: list[float]  # [lng, lat] — GeoJSON order

    @field_validator("coordinates")
    @classmethod
    def valid_geojson_point(cls, v: list[float]) -> list[float]:
        if len(v) != 2 or not (-180 <= v[0] <= 180) or not (-90 <= v[1] <= 90):
            raise ValueError(f"invalid GeoJSON coordinates: {v}")
        return v


class Location(BaseModel):
    city: str | None = None
    state: str | None = None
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
    photo_url: str | None = None
    bio: str = ""
    location: Location
    expertise: list[str] = Field(default_factory=list)
    social: Social = Field(default_factory=Social)
    last_synced: datetime
    is_active: bool = True
