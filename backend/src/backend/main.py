from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import certifi
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pymongo import AsyncMongoClient

from .routers import ambassadors, nearby, search
from .settings import get_settings


@asynccontextmanager
async def lifespan(the_app: FastAPI) -> AsyncIterator[None]:
    """Open one ``AsyncMongoClient`` for the app's lifetime, close it on shutdown."""
    settings = get_settings()
    client: AsyncMongoClient[dict[str, Any]] = AsyncMongoClient(settings.mongodb_uri, tls=True, tlsCAFile=certifi.where())
    the_app.state.mongo_client = client
    the_app.state.ambassadors = client[settings.mongodb_db][
        settings.mongodb_ambassadors_collection
    ]
    try:
        yield
    finally:
        await client.close()


app = FastAPI(title="WTM Global Pulse API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_methods=["GET"],
    allow_headers=["*"],
)

app.include_router(ambassadors.router)
app.include_router(search.router)
app.include_router(nearby.router)


@app.get("/health", tags=["health"])
async def health() -> dict[str, str]:
    return {"status": "ok"}
