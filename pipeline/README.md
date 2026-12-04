# WTM Global Pulse — Pipeline

Python 3.14 data pipeline that powers the [WTM Global Ambassador Map](../). Runs daily via GitHub Actions: pulls Ambassadors from the Advocu API, normalises them, geocodes their locations against Nominatim, and upserts the result into MongoDB for the FastAPI backend to serve.

## Flow

```
Advocu API ──► fetch ──► clean ──► geocode ──► MongoDB upsert ──► prune orphans
```

- **`sources/advocu/`** — Advocu adapter: OIDC `client_credentials`, paginated, retries on 429/5xx. **The only Advocu-aware package; swap this whole subpackage when Advocu is replaced (2027).** Public surface: `Member` (the wire-shape model) and `iter_member_profiles` (the iterator the orchestrator calls).
- **`clean.py`** — Transforms `Member → Ambassador`: HTML stripping, URL normalisation, controlled-vocabulary expertise mapping. Drops offboarded members and anyone without the `Ambassador Map` opt-in tag in Advocu.
- **`geocode.py`** — Nominatim lookups at ≤1 req/s, with a MongoDB-backed cache keyed by `city|country` so daily runs stay fast.
- **`db.py`** — Mongo connection, indexes, and write helpers (upsert, prune).
- **`models/ambassador.py`** — The domain model (`Ambassador`, `Location`, `Social`, `Coordinates`) — survives any source swap.
- **`orchestrate.py`** — Wires the steps together and prunes records that no longer appear in the upstream feed.

### Pydantic vs `@dataclass`

The codebase uses both deliberately:

- **Pydantic models** at I/O boundaries — wherever data crosses a trust boundary and needs parsing, validation, or serialisation. Used for the Advocu payload (`sources.advocu.Member`), the Mongo document shape (`models.ambassador.Ambassador` + `Location` + `Social` + `Coordinates`), and environment-loaded config (`settings.Settings`).
- **`@dataclass`** for purely in-process state with no parsing or wire format — currently just `orchestrate.RunStats`, a typed counter bag scoped to one run.

Rule of thumb: Pydantic at the edges, `@dataclass` for internal value objects.

## Quick start

Requires Python 3.14 and [uv](https://docs.astral.sh/uv/). Create a `.env` (see `.env.example` at the repo root) with:

- `ADVOCU_TOKEN_URL`
- `ADVOCU_CLIENT_ID`
- `ADVOCU_CLIENT_SECRET`
- `MONGODB_URI`

Then:

```bash
uv sync                 # install dependencies
uv run pipeline         # full sync (fetch → clean → geocode → upsert → prune)
uv run pytest           # tests
uv run ruff check       # lint
uv run mypy             # type checks
```

## Automation

`.github/workflows/sync.yml` runs `uv run pipeline` daily at 03:00 UTC. Secrets are injected as GitHub Actions secrets — never commit them.

## Notes

- Coordinates are stored as GeoJSON `[lng, lat]`, not `[lat, lng]`.
- `_id` in MongoDB is the Advocu member ID; upserts depend on this.
- Email is collected but is PII; the backend must never expose it.
- The prune step at the end of each run is destructive by design; a fetch failure aborts before it, so a partial run never wipes the collection.
