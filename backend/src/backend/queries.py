import asyncio
import re
from typing import Any

import pymongo

from .db import AmbassadorCollection

# Never return email to the API layer — PII.
_PROJECTION: dict[str, int] = {"email": 0}


def build_filters(
        q: str | None = None,
        expertise: str | None = None,
        country: str | None = None,
        city: str | None = None,
) -> dict[str, Any]:
    """Build the Mongo filter for the list and search endpoints."""
    mongo_filter: dict[str, Any] = {}

    if q:
        pattern = re.escape(q)
        mongo_filter["$or"] = [
            {"name": {"$regex": pattern, "$options": "i"}},
            {"bio": {"$regex": pattern, "$options": "i"}},
        ]

    if expertise:
        tags = [tag.strip() for tag in expertise.split(",") if tag.strip()]
        if tags:
            mongo_filter["expertise"] = {"$in": tags}

    if country:
        countries = [c.strip() for c in country.split(",") if c.strip()]
        if countries:
            mongo_filter["location.country"] = {"$in": countries}

    if city:
        mongo_filter["location.city"] = {"$regex": f"^{re.escape(city)}$", "$options": "i"}

    return mongo_filter


def build_nearby_filter(lat: float, lng: float, radius_km: float) -> dict[str, Any]:
    """Build the geospatial filter for ``GET /nearby``.

    Coordinates are GeoJSON ``[lng, lat]`` order — do not flip. ``$near``
    expects ``$maxDistance`` in metres, so kilometres are scaled by 1000.
    """
    return {
        "location.coordinates": {
            "$near": {
                "$geometry": {"type": "Point", "coordinates": [lng, lat]},
                "$maxDistance": radius_km * 1000,
            }
        },
    }


async def paginate(
        coll: AmbassadorCollection,
        mongo_filter: dict[str, Any],
        page: int,
        limit: int,
) -> tuple[list[dict[str, Any]], int]:
    """Return one page of matching documents and the total match count."""
    skip = (page - 1) * limit
    cursor = coll.find(
        mongo_filter,
        projection=_PROJECTION,
        skip=skip,
        limit=limit,
        sort=[("name", pymongo.ASCENDING)],
    )
    items, total = await asyncio.gather(
        cursor.to_list(limit),
        coll.count_documents(mongo_filter),
    )
    return items, total


async def run_nearby(
        coll: AmbassadorCollection,
        mongo_filter: dict[str, Any],
        limit: int,
) -> list[dict[str, Any]]:
    """Return ambassadors near a point. ``$near`` yields them distance-sorted."""
    cursor = coll.find(mongo_filter, projection=_PROJECTION, limit=limit)
    return await cursor.to_list(limit)
