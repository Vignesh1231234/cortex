# Architecture

CORTEX is a single-owner, self-hosted workspace. PostgreSQL owns persistent records. Redis handles small queue and rate-limit records. The web demo runs independently of the API and uses sample text only.

## Ingestion

```mermaid
flowchart LR
  Upload["File or URL"] --> API["Validate input and create queued row"]
  API --> Jobs["Redis job"]
  API --> DB["PostgreSQL document"]
  Jobs --> Worker["Worker claims renewable lease"]
  DB --> Worker
  Worker --> Fetch["Extract text or fetch pinned public IP"]
  Fetch --> Split["Rust sentence-aware chunking"]
  Split --> Embeddings["Embedding adapter"]
  Embeddings --> Write["Commit chunks, vectors and ready status"]
  Write --> DB
```

A row lock and an incrementing attempt number guard writes. The recovery job picks up queued documents and expired leases. A failed upload retains its bytes for retry. A successful upload keeps searchable text and metadata and clears the source bytes. Back up PostgreSQL to preserve the library.

## Search and chat

```mermaid
flowchart LR
  UI["Next.js"] --> Auth["FastAPI auth and rate limits"]
  Auth --> KW["Rust BM25 index"]
  Auth --> Vector["pgvector cosine ranking"]
  KW --> Fuse["Reciprocal rank fusion"]
  Vector --> Fuse
  Fuse --> LLM["Configured chat provider"]
  Fuse --> Sources["Structured source passages"]
  LLM --> SSE["SSE tokens, citations and status"]
  Sources --> SSE
  SSE --> UI
```

BM25 indexes are cached per workspace and filter. Cached indexes are rebuilt when the ready-document signature changes. Keyword indexing considers the newest 12,000 matching chunks for a query scope. Semantic retrieval queries PostgreSQL with the same workspace and filter constraints. If query embedding is unavailable, keyword ranking can still return passages. WASM search previews the first passage of up to 200 authorized sources and then yields to full hybrid results.

Redis caches generated query embeddings for five minutes using workspace-scoped, hashed keys. Daily storage analytics attribute the original size of currently retained sources to their creation dates.

Each chat streams a session event, token events, citations, and done. A chat lock prevents concurrent answers to the same session. Sources are untrusted data in the model prompt. The application links citations only to passages retrieved for that request. Prompts and passages are sent to the selected generation provider.

## Security and operations

- The owner key is configured through `BOOTSTRAP_KEY`. Workspace API keys use 32 random bytes and are stored as SHA-256 hashes. Rotate a key after exposure.
- Workspace access and scopes are checked before data retrieval. Redis applies per-key sliding-window limits. Scoped credentials cannot create workspaces or manage keys.
- URL downloads resolve every redirect and pin the connection to an approved public address. HTTP(S) only, standard ports only. Run the worker with network egress restrictions if deployed outside the local Compose environment.
- The proxy binds to loopback by default. Deploy behind HTTPS with explicit network access rules for remote use. Restrict access to PostgreSQL, Redis, and Ollama.
- The web tab holds the access key in session storage. Treat the client origin as trusted. Markdown disables embedded images and raw HTML.
- Search queries, answers, and passages may contain private data. Use the local providers when those records must stay on your machine.
- The 768-dimension schema assumes a consistent embedding model. Rebuild the corpus if model or dimension changes. Measured latency includes application processing, and output token counts are estimates.

