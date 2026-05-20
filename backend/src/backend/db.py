from typing import Annotated, Any

from fastapi import Depends, Request
from pymongo.asynchronous.collection import AsyncCollection

AmbassadorCollection = AsyncCollection[dict[str, Any]]


def get_ambassadors(request: Request) -> AmbassadorCollection:
    """FastAPI dependency yielding the ambassadors collection."""
    return request.app.state.ambassadors  # type: ignore[no-any-return]


# Reusable dependency alias — inject with ``coll: AmbassadorsDep`` in routers.
AmbassadorsDep = Annotated[AmbassadorCollection, Depends(get_ambassadors)]
