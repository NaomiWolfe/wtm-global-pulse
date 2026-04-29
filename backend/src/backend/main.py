from fastapi import FastAPI

from backend.routers import ambassadors, nearby, search

app = FastAPI(title="WTM Global Ambassador Map API")

app.include_router(ambassadors.router)
app.include_router(search.router)
app.include_router(nearby.router)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
