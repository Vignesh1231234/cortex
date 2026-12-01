# API reference

Open `/docs` in the running stack for Swagger UI, or see [the generated schema](openapi.json). Send `X-API-Key` on protected endpoints. Use the owner key for workspace creation and credential management.

## Common operations

The examples below use a POSIX shell. Set `CORTEX_TOKEN` to your owner or scoped key. `WS` is the returned workspace ID.

```bash
BASE=http://127.0.0.1:8080
curl -fsS -X POST "$BASE/v1/workspaces" -H "X-API-Key: $CORTEX_TOKEN" \
  -H "Content-Type: application/json" -d '{"name":"Research"}'

curl -fsS -X POST "$BASE/v1/workspaces/$WS/keys" -H "X-API-Key: $CORTEX_TOKEN" \
  -H "Content-Type: application/json" -d '{"name":"Research tool","scopes":["search","chat"],"rate_limit":60}'

curl -fsS -X POST "$BASE/v1/workspaces/$WS/documents/upload" \
  -H "X-API-Key: $CORTEX_TOKEN" -F "file=@notes.md"

curl -fsS -X POST "$BASE/v1/workspaces/$WS/search" -H "X-API-Key: $CORTEX_TOKEN" \
  -H "Content-Type: application/json" -d '{"query":"Atlas research","limit":5}'

curl -fsSN -X POST "$BASE/v1/workspaces/$WS/chat" -H "X-API-Key: $CORTEX_TOKEN" \
  -H "Content-Type: application/json" -d '{"question":"What did Atlas find?"}'
```

The upload returns `202 Accepted`. Poll `GET /v1/workspaces/{workspace_id}/documents/{document_id}` until the status is `ready` or `failed`.

```json
{
  "id": "23c9e3c1-4605-4af4-a32e-e71f6a9e9270",
  "title": "notes.md",
  "kind": "md",
  "source_url": null,
  "byte_size": 2148,
  "status": "queued",
  "progress": 0,
  "error": null,
  "created_at": "2026-12-01T03:00:00Z"
}
```

## Endpoint map

| Method and route under `/v1/workspaces/{workspace_id}` | Purpose | Scope |
| --- | --- | --- |
| `GET /documents`, `GET /documents/{id}` | List or read source metadata | `documents:read` |
| `POST /documents/upload`, `POST /documents/url`, `POST /documents/{id}/retry`, `DELETE /documents/{id}` | Ingest, retry, delete | `documents:write` |
| `POST /search`, `GET /preview` | Hybrid search and keyword preview data | `search` |
| `POST /chat`, `GET /chat/sessions`, `GET /chat/sessions/{id}` | Stream and retrieve conversations | `chat` |
| `GET /usage` | Last 14 days of usage | `usage` |
| `GET /keys`, `POST /keys`, `DELETE /keys/{id}`, `POST /keys/{id}/rotate` | Manage API keys | Owner |

## Stream events

| Event | Data |
| --- | --- |
| `session` | `{"id":"…"}` |
| `token` | `{"text":"A piece of the answer"}` |
| `citations` | `{"items":[…]}`, with excerpt, source title, position, and citation number |
| `done` | `{}` |
| `error` | `{"message":"The chat response could not be completed"}` |

Send the returned session ID as `session_id` to add another turn. An in-flight request on the same session returns `409`. Keys return `secret` only on creation and rotation. Rate limiting uses a 60-second sliding window and returns `429` with `Retry-After`.

