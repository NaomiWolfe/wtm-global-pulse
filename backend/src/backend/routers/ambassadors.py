from typing import Annotated

from fastapi import APIRouter, Query

from ..db import AmbassadorsDep
from ..models import AmbassadorPage
from ..queries import build_filters, paginate

router = APIRouter(prefix="/ambassadors", tags=["ambassadors"])


@router.get("")
async def list_ambassadors(
    coll: AmbassadorsDep,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> AmbassadorPage:
    """List active ambassadors, paginated."""
    items, total = await paginate(coll, build_filters(), page, limit)
    return AmbassadorPage(items=items, page=page, limit=limit, total=total)
