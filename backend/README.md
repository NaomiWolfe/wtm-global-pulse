# WTM Global Pulse — Backend

Read-only FastAPI service for the [WTM Global Ambassador Map](../). Serves the
`ambassadors` collection that the pipeline populates in MongoDB; consumed by the
React + Leaflet frontend.

## Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/ambassadors` | Active ambassadors, paginated (`page`, `limit`) |
| `GET` | `/search` | Full-text + filter search (`q`, `expertise`, `country`, `city`, `page`, `limit`) |
| `GET` | `/nearby` | Geospatial proximity (`lat`, `lng`, `radius_km`, `limit`) |
| `GET` | `/health` | Health check |

Interactive OpenAPI docs at `/docs`.

## Layout

- **`settings.py`** — `pydantic-settings` config from `.env` (`MONGODB_URI`, db/collection names, CORS origins).
- **`db.py`** — `AsyncMongoClient` lifecycle (`lifespan`) and the `AmbassadorsDep` collection dependency.
- **`models.py`** — response models. `AmbassadorOut` omits `email` — type-level PII enforcement.
- **`queries.py`** — pure Mongo filter builders + async executors (project `email` out as defence-in-depth).
- **`routers/`** — one router per endpoint group.

Strictly read-only: no writes, no index creation — the pipeline owns the schema and indexes.

## Quick start

Requires Python 3.14 and [uv](https://docs.astral.sh/uv/). Create a `.env` with:

- `MONGODB_URI`

Then:

```bash
uv sync                 # install dependencies
uv run fastapi dev      # dev server on :8000 (/health, /docs)
uv run pytest           # tests
uv run ruff check       # lint
```

`fastapi run` serves the production server. The app entrypoint is declared via
`[tool.fastapi]` in `pyproject.toml`, so neither command needs a path.

## Notes

- `email` is PII — it lives in MongoDB but is never exposed by any endpoint.
- Coordinates are GeoJSON `[lng, lat]`, not `[lat, lng]`.
- `/search` does a case-insensitive substring (`$regex`) match on name/bio so partial typeahead input matches — no text index required. `/nearby` needs the `loc_2dsphere` index created by the pipeline. Unit tests mock the DB and do not exercise `$regex`/`$near` semantics.
