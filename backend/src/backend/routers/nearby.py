from typing import Annotated

from fastapi import APIRouter, Query

from ..db import AmbassadorsDep
from ..models import AmbassadorOut
from ..queries import build_nearby_filter, run_nearby

router = APIRouter(prefix="/nearby", tags=["nearby"])


@router.get("")
async def nearby_ambassadors(
    coll: AmbassadorsDep,
    lat: Annotated[float, Query(ge=-90, le=90, description="Latitude")],
    lng: Annotated[float, Query(ge=-180, le=180, description="Longitude")],
    radius_km: Annotated[float, Query(gt=0, description="Search radius in km")] = 100,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
) -> list[AmbassadorOut]:
    """Active ambassadors within ``radius_km`` of a point, nearest first."""
    mongo_filter = build_nearby_filter(lat, lng, radius_km)
    docs = await run_nearby(coll, mongo_filter, limit)
    return [AmbassadorOut.model_validate(doc) for doc in docs]
