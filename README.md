# WTM Global Ambassador Map

Public, interactive world map of Women Techmakers Ambassadors. See [`SPEC.md`](./SPEC.md) for architecture, data model, and phasing.

## Layout

- `pipeline/` — Python 3.14 daily Advocu→MongoDB sync (CRON)
- `backend/` — FastAPI read-only API
- `frontend/` — React + Vite + Tailwind v4 + Leaflet

The three components are independently deployable; MongoDB is the only glue.

## Quickstart

Copy `.env.example` to `.env` and fill in `ADVOCU_API_KEY` and `MONGODB_URI`.

```bash
# Pipeline (one-shot run)
cd pipeline && uv run pipeline

# Backend (FastAPI dev server, http://localhost:8000)
cd backend && uv run uvicorn backend.main:app --reload

# Frontend (Vite dev server, http://localhost:5173)
cd frontend && npm run dev
```
