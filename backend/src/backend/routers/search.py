from typing import Annotated

from fastapi import APIRouter, Query

from ..db import AmbassadorsDep
from ..models import AmbassadorPage
from ..queries import build_filters, paginate

router = APIRouter(prefix="/search", tags=["search"])


@router.get("")
async def search_ambassadors(
    coll: AmbassadorsDep,
    q: Annotated[str | None, Query(description="Free-text search over name and bio")] = None,
    expertise: Annotated[
        str | None, Query(description="Comma-separated expertise tags")
    ] = None,
    country: Annotated[
        str | None, Query(description="Comma-separated country names")
    ] = None,
    city: Annotated[str | None, Query()] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> AmbassadorPage:
    """Full-text + filter search over active ambassadors, paginated."""
    mongo_filter = build_filters(q=q, expertise=expertise, country=country, city=city)
    items, total = await paginate(coll, mongo_filter, page, limit)
    return AmbassadorPage(items=items, page=page, limit=limit, total=total)
