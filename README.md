<div align="center">

<img src="docs/assets/hero.svg" alt="CORTEX — personal knowledge engine" width="100%"/>

<br/>

# 🧠 CORTEX

### Your research. Within reach. &nbsp;·&nbsp; *a personal knowledge engine*

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&size=18&duration=2600&pause=900&color=A78BFA&center=true&vCenter=true&width=760&lines=Drop+in+PDFs%2C+Markdown+%26+text+%E2%80%94+or+a+public+URL;BM25+%E2%9C%9A+pgvector+cosine+%E2%9C%9A+reciprocal-rank+fusion;Streaming+answers+with+clickable+%5B1%5D+citations;Workspace-scoped+API+keys+%C2%B7+rate+limits+%C2%B7+usage+analytics;Rust+core+%C2%B7+FastAPI+%C2%B7+Next.js+%C2%B7+WASM+preview" alt="animated feature ticker"/>

<br/>

<!-- ===================== SKILL BADGES ===================== -->
### 🛠️ Skills & Tech Stack

<p>
<img src="https://img.shields.io/badge/Rust-1.100-000000?style=for-the-badge&logo=rust&logoColor=white"/>
<img src="https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white"/>
<img src="https://img.shields.io/badge/FastAPI-0.121-009688?style=for-the-badge&logo=fastapi&logoColor=white"/>
<img src="https://img.shields.io/badge/Pydantic-2-E92063?style=for-the-badge&logo=pydantic&logoColor=white"/>
<img src="https://img.shields.io/badge/SQLAlchemy-2.0-D71F00?style=for-the-badge&logo=sqlalchemy&logoColor=white"/>
<img src="https://img.shields.io/badge/Alembic-1.15-6BA81E?style=for-the-badge&logoColor=white"/>
<img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?style=for-the-badge&logo=postgresql&logoColor=white"/>
<img src="https://img.shields.io/badge/pgvector-0.8-4169E1?style=for-the-badge&logoColor=white"/>
<img src="https://img.shields.io/badge/Redis-7-DC382C?style=for-the-badge&logo=redis&logoColor=white"/>
<img src="https://img.shields.io/badge/arq-0.26-DC382C?style=for-the-badge&logoColor=white"/>
<img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white"/>
<img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black"/>
<img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white"/>
<img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white"/>
<img src="https://img.shields.io/badge/shadcn--style-components-000000?style=for-the-badge&logo=shadcnui&logoColor=white"/>
<img src="https://img.shields.io/badge/Recharts-3-22B5BF?style=for-the-badge&logoColor=white"/>
<img src="https://img.shields.io/badge/PyO3-0.27-000000?style=for-the-badge&logo=rust&logoColor=white"/>
<img src="https://img.shields.io/badge/wasm--bindgen-0.2.130-654FF0?style=for-the-badge&logo=webassembly&logoColor=white"/>
<img src="https://img.shields.io/badge/WASM-Preview-654FF0?style=for-the-badge&logo=webassembly&logoColor=white"/>
<img src="https://img.shields.io/badge/Ollama-local-000000?style=for-the-badge&logo=ollama&logoColor=white"/>
<img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white"/>
<img src="https://img.shields.io/badge/GitHub_Actions-CI-2088FF?style=for-the-badge&logo=githubactions&logoColor=white"/>
<img src="https://img.shields.io/badge/Ruff-lint-D7FF64?style=for-the-badge&logo=ruff&logoColor=black"/>
<img src="https://img.shields.io/badge/Playwright-E2E-2EAD33?style=for-the-badge&logo=playwright&logoColor=white"/>
<img src="https://img.shields.io/badge/OpenAPI-3.1-6BA539?style=for-the-badge&logo=openapiinitiative&logoColor=white"/>
<img src="https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge&logoColor=white"/>
</p>

<p>
<img src="https://img.shields.io/badge/CI-GitHub_Actions-6254ac"/>
<img src="https://img.shields.io/badge/Core-Rust-6254ac"/>
<img src="https://img.shields.io/badge/API-Python_3.12-6254ac"/>
<img src="https://img.shields.io/badge/Deploy-Docker_Compose-6254ac"/>
<img src="https://img.shields.io/badge/PRs-welcome-6254ac"/>
<img src="https://img.shields.io/github/last-commit/Vignesh1231234/cortex?label=last%20commit&color=6254ac"/>
<img src="https://img.shields.io/github/stars/Vignesh1231234/cortex?style=flat&color=6254ac"/>
<img src="https://img.shields.io/github/forks/Vignesh1231234/cortex?style=flat&color=6254ac"/>
<img src="https://img.shields.io/github/issues/Vignesh1231234/cortex?color=6254ac"/>
<img src="https://img.shields.io/github/repo-size/Vignesh1231234/cortex?color=6254ac"/>
</p>

</div>

<img src="docs/assets/divider.svg" width="100%" alt=""/>

## ✨ What is CORTEX?

A decision recorded in a PDF or a meeting note is useful only if you can find it later. **CORTEX** indexes the sources you already trust and shows the original passage behind every search result and answer. It runs **locally by default** and can use a hosted model provider if you configure one.

```text
 📥 upload PDFs / Markdown / text  ·  🌐 index a public URL  ·  🔎 BM25 + vector hybrid search
 💬 streaming answers with [1] [2] citations  ·  🔑 scoped API keys  ·  📊 usage + latency analytics
```

- 📥 **Upload & index** PDFs, Markdown, and text — or index a public URL. Library reports progress and supports retries.
- 🔎 **Hybrid search** via **Rust BM25** + **pgvector cosine** similarity, fused with reciprocal rank fusion. The command palette offers a **WASM keyword preview** for authorized content.
- 💬 **Streamed answers** with clickable citations (SSE) and saved conversations.
- 🔑 **Workspace-scoped API keys** — create, rotate, revoke, per-key rate limits + request metrics.
- 📊 **Usage analytics** — requests, latency, top queries, storage; responsive light/dark UI.

<img src="docs/assets/divider.svg" width="100%" alt=""/>

## 🎬 See it in action

<div align="center">

### 🎞️ Watch the demo
**Search → hybrid match → streamed answer → clickable citation → light theme.** (No backend needed — demo mode.)

[![CORTEX demo recording](docs/assets/demo.gif)](docs/assets/demo.mp4)

**▶️ [Watch video (MP4)](docs/assets/demo.mp4)** &nbsp;·&nbsp; **[WebM](docs/assets/demo.webm)** &nbsp;·&nbsp; **[Animated GIF](docs/assets/demo.gif)**

<details>
<summary>📹 Embedded video player</summary>
<br/>
<video src="https://raw.githubusercontent.com/Vignesh1231234/cortex/main/docs/assets/demo.mp4" controls loop muted playsinline width="820"></video>
</details>

</div>

### 📸 Screenshots

<div align="center">

| 🏠 Home workspace | 🔎 Command palette search |
| :--: | :--: |
| <img src="docs/assets/shot-home.png" width="420" alt="CORTEX home workspace"/> | <img src="docs/assets/shot-search.png" width="420" alt="CORTEX command palette search results"/> |

| 💬 Streamed answer | 🎯 Clickable citation |
| :--: | :--: |
| <img src="docs/assets/shot-chat.png" width="420" alt="CORTEX streamed answer"/> | <img src="docs/assets/shot-citation.png" width="420" alt="CORTEX highlighted citation"/> |

| 🌞 Light theme | 📚 Library |
| :--: | :--: |
| <img src="docs/assets/shot-light.png" width="420" alt="CORTEX light theme"/> | <img src="docs/assets/shot-library.png" width="420" alt="CORTEX library view"/> |

| 🧭 About page | 📱 Mobile |
| :--: | :--: |
| <img src="docs/assets/shot-about.png" width="420" alt="CORTEX about page"/> | <img src="docs/assets/shot-mobile.png" width="240" alt="CORTEX mobile view"/> |

</div>

<img src="docs/assets/divider.svg" width="100%" alt=""/>

## 🚀 Quick start

Install **Docker Compose** and **Python 3.12+**. Allow disk space for local Ollama models.

```sh
python scripts/setup_env.py          # 🌱 creates .env with generated POSTGRES_PASSWORD + BOOTSTRAP_KEY
docker compose up --build -d         # 🐳 brings up PostgreSQL, Redis, Ollama, API, worker, web, gateway
docker compose ps
```

Then open **[http://127.0.0.1:8080](http://127.0.0.1:8080)** → **Connect workspace** → enter `BOOTSTRAP_KEY` from `.env` → create a workspace.

- First start downloads local chat + embedding models (`qwen2.5:3b`, `nomic-embed-text`). Follow with `docker compose logs -f ollama-init`.
- Once the worker is healthy, `make seed` adds sample sources.
- **API docs** at [http://127.0.0.1:8080/docs](http://127.0.0.1:8080/docs).
- Stop with `docker compose down` (volumes kept).

### 🎛️ Frontend demo

```sh
cd web && npm ci && npm run dev     # 👉 http://localhost:3000
```

The demo uses sample documents and extracts matching passages locally. Connecting a workspace adds real ingestion, hybrid retrieval, streamed chat, and key management. For live API dev set `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000` in `web/.env.local`.

### 🔧 Manual setup

| Component | Setup |
| --- | --- |
| **PostgreSQL 17 + pgvector** | Create DB, set `DATABASE_URL` (asyncpg URL). The migration creates the `vector` extension. |
| **Redis** | Start Redis 7, set `REDIS_URL`. |
| **Models** | Local: install Ollama, pull `nomic-embed-text` + `qwen2.5:3b`. Or hosted provider vars below. |
| **Rust** | `cargo test --manifest-path core/Cargo.toml --workspace --locked`. WASM: `make wasm`. |
| **Python** | Python 3.12 venv, install `maturin`, `maturin develop --release --locked --manifest-path core/crates/cortex-py/Cargo.toml`. From `api/`, `pip install .[dev]`, `alembic upgrade head`. |
| **Worker** | From `api/`, `arq cortex.ingestion.WorkerSettings`. |
| **HTTP API** | From `api/`, `uvicorn cortex.main:app --reload`. |
| **Web** | `cd web`, `npm ci`, `npm run dev`. |

> Cargo + maturin need a native linker. On Windows use Visual Studio Build Tools or the Rust GNU toolchain with MinGW. `make` is a convenience wrapper; each service can run directly.

<img src="docs/assets/divider.svg" width="100%" alt=""/>

## 🏗️ Architecture

```mermaid
flowchart LR
  UI["Next.js workspace"] --> API["FastAPI"]
  UI --> WASM["Rust WASM preview"]
  API --> Rust["Rust BM25 + rank fusion via PyO3"]
  API --> PG["PostgreSQL + pgvector"]
  API --> Redis["Redis queue + rate limits"]
  Redis --> Worker["Ingestion worker"]
  Worker --> Rust
  Worker --> PG
  Worker --> Models["Embedding + chat provider adapters"]
  API --> Models
  API -->|"SSE tokens + citations"| UI
```

| Layer | Stack |
| --- | --- |
| **Core** | Rust, **PyO3**, **wasm-bindgen** — shared tokenization, BM25, chunking, candidate fusion across Python & browser builds. |
| **API** | FastAPI, SQLAlchemy, Alembic — input validation, scoped access, SSE streaming, migrations. |
| **Data** | PostgreSQL + pgvector, Redis + **arq** — durable storage, async ingestion, throttling. |
| **Web** | Next.js 16, React 19, TypeScript, Tailwind v4, shadcn-style components, Recharts. |
| **Deploy** | Docker Compose, Nginx, GitHub Actions. |

Full details: **[Architecture](docs/ARCHITECTURE.md)** · **[API reference + curl](docs/API.md)** · **[OpenAPI schema](docs/openapi.json)** · **[Benchmarks](docs/BENCHMARKS.md)** · **[Showcase](docs/SHOWCASE.md)**.

<img src="docs/assets/divider.svg" width="100%" alt=""/>

## 📊 Project statistics

> Measured from this repository snapshot. Re-run `git ls-files | wc -l`, `cloc`, or `tokei` to refresh. Dynamic badges above reflect live GitHub stats.

| Metric | Value |
| --- | ---: |
| 🦀 Rust crates | **3** (`cortex-core`, `cortex-py`, `cortex-wasm`) |
| 🦀 Rust source files / LOC | **4** / **~435** |
| 🐍 Python source files / LOC | **19** / **~2,429** |
| ⚛️ TypeScript/TSX files / LOC | **14** / **~4,139** |
| 🎨 CSS (Tailwind) LOC | **~1,405** |
| 🔌 HTTP API endpoints | **20** across **17** paths |
| 🧬 OpenAPI schemas | **22** |
| 🗄️ Alembic migrations | **2** |
| ✅ Rust unit + property tests | **2** (+ proptest) |
| ✅ Python API tests | **14** unit + **2** integration (gated `CORTEX_INTEGRATION=1`) |
| ✅ Playwright E2E tests | **4** Chromium smoke tests |
| 🎯 Coverage gate | **≥ 81%** (`--cov-fail-under=81`; ~83% observed) |
| 🐳 Compose services | **9** (postgres · redis · ollama · ollama-init · migrate · api · worker · web · gateway) |
| ⚙️ CI jobs | **4** (core · api · web · images) |
| 🏁 Benchmarks | Rust Criterion `bm25/10000/top10` + `compare.py` Rust-vs-Python |

### ⚡ Benchmark snapshot

| Engine | Build s | p50 ms | p95 ms | Queries/s | Peak RSS MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Rust via PyO3** | 0.069 | 5.359 | 10.628 | 163.421 | 27.562 |
| Pure Python | 0.060 | 8.025 | 13.209 | 113.191 | 23.066 |

Windows x86-64 · Rust 1.100.1 · Python 3.12.10 · 10,000 docs · 150 queries. Reproduce with `make bench`. See [docs/BENCHMARKS.md](docs/BENCHMARKS.md).

<img src="docs/assets/divider.svg" width="100%" alt=""/>

## ⚙️ Configuration

| Variable | Purpose |
| --- | --- |
| `POSTGRES_PASSWORD` | Compose database password (setup script generates URL-safe value). |
| `BOOTSTRAP_KEY` | Owner credential. **≥ 32 characters.** |
| `DATABASE_URL`, `REDIS_URL` | Service addresses for manual deployments. |
| `ALLOWED_ORIGINS` | Exact allowed browser origins, comma-separated. |
| `MAX_UPLOAD_BYTES`, `MAX_DOCUMENT_CHARS` | Upload + extraction limits. |
| `CHAT_PROVIDER`, `CHAT_MODEL` | `local`, `openai`, or `anthropic` + model. |
| `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL` | `local` or `openai`. Schema requires **768 dims**. |
| `LOCAL_BASE_URL`, `OPENAI_BASE_URL` | Trusted operator-configured provider endpoints. |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | Provider credentials, only when used. |
| `NEXT_PUBLIC_API_URL` | Browser API base for manual dev. Compose uses same-origin routing. |

For OpenAI embeddings use `EMBEDDING_MODEL=text-embedding-3-small`, one model per indexed corpus. Keep private data local + bind the proxy to loopback. See **[security & operations](docs/ARCHITECTURE.md#security-and-operations)**.

<img src="docs/assets/divider.svg" width="100%" alt=""/>

## ✅ Verification (everything green)

| Stage | Commands |
| --- | --- |
| **Core** | `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets --locked -- -D warnings`, `cargo test --workspace --locked` from `core/`. |
| **Backend** | From `api/`: `ruff check .`, `ruff format --check .`, `pytest --cov=cortex`. Set `CORTEX_INTEGRATION=1` after `alembic upgrade head` + Redis for integration. |
| **Frontend** | From `web/`: `npm run lint`, `npm run typecheck`, `npm run build`, `npx playwright install chromium`, `npm test`. |
| **Services** | `docker compose config -q`, `docker compose build`, `docker compose up -d`, check `/ready`, import a sample source. |
| **Benchmarks** | `make bench` with native wheel installed. |

`make test` · `make lint` · `make bench` wrap it all. CI runs `.github/workflows/ci.yml`.

<img src="docs/assets/divider.svg" width="100%" alt=""/>

## 🗺️ Project layout

```text
core/      Rust search · Python wheel · browser WASM
  crates/cortex-core   BM25 + cosine + RRF + chunker (+ proptest, criterion bench)
  crates/cortex-py     PyO3 `cortex_native` wheel
  crates/cortex-wasm   `PreviewIndex` WASM module
  benchmarks/          compare.py (Rust vs pure-Python)
api/       FastAPI app · ingestion worker · Alembic migrations · tests
  cortex/              app code
  migrations/          alembic
  scripts/             seed · export_openapi
  tests/               unit + integration
web/       Next.js 16 app · shadcn-style UI · Recharts · Playwright
  app/                 routes (/, /about)
  components/          cortex · panels · ui
  lib/                 api · demo · generated (OpenAPI) · utils
  public/wasm/         generated WASM (not committed)
  tests/               Playwright smoke tests
deploy/    Dockerfiles · Nginx
docs/      Architecture · API · Benchmarks · Showcase · Conduct · Contributing · assets
scripts/   setup_env.py
.github/   CI workflows
```

## 🤝 Contributing

PRs welcome! See **[Contributing](docs/CONTRIBUTING.md)** and our **[Code of Conduct](docs/CODE_OF_CONDUCT.md)**.
Run `make lint`, `make test`, and `make bench` as relevant.

## 📜 License

**MIT** — see [LICENSE](LICENSE). © 2026 CORTEX contributors.
CORTEX builds on upstream Rust, Python, TypeScript, PostgreSQL, Redis, Ollama, Next.js, React, and Tailwind projects.

<div align="center">
<br/>
<img src="docs/assets/footer.svg" width="100%" alt="CORTEX"/>
<br/>
<sub>Made with 🦀 Rust · 🐍 Python · ⚛️ TypeScript · and a little animation magic ✨</sub>
</div>
