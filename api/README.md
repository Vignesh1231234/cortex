<div align="center">

# 🐍 `api` — CORTEX FastAPI backend

**Async workspace-scoped knowledge API** — ingestion worker, hybrid retrieval, streaming cited chat, scoped keys, usage analytics.

[![FastAPI](https://img.shields.io/badge/FastAPI-0.121-009688?logo=fastapi&logoColor=white)](#)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](#)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_17-pgvector-4169E1?logo=postgresql&logoColor=white)](#)
[![Redis](https://img.shields.io/badge/Redis_7-arq-DC382C?logo=redis&logoColor=white)](#)

</div>

## Layout

```
cortex/          app: main · auth · db · ingestion · retrieval · providers · schema · settings · usage
migrations/      Alembic (0001_initial · 0002_message_positions)
scripts/         seed · export_openapi
tests/           test_core (unit) · test_integration (CORTEX_INTEGRATION=1)
```

## Setup

```sh
python -m venv .venv && . .venv/Scripts/activate   # Windows; use .venv/bin/activate on POSIX
pip install maturin
maturin develop --release --locked --manifest-path ../core/crates/cortex-py/Cargo.toml
pip install -e ".[dev]"
alembic upgrade head
```

## Run

```sh
uvicorn cortex.main:app --reload          # HTTP API  → http://127.0.0.1:8000
arq cortex.ingestion.WorkerSettings       # ingestion worker (needs Redis + PostgreSQL)
python -m scripts.seed                    # sample sources
python -m scripts.export_openapi          # regenerate ../docs/openapi.json
```

## Verify

```sh
ruff check . && ruff format --check .
pytest --cov=cortex --cov-fail-under=81
# integration: real PostgreSQL+pgvector + Redis, alembic upgrade head, then CORTEX_INTEGRATION=1 pytest
```

API reference + curl: [`docs/API.md`](../docs/API.md) · live `/docs` · schema [`docs/openapi.json`](../docs/openapi.json).
