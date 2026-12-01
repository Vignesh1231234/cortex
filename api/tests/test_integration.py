import io
import os
import secrets
from uuid import uuid4

import httpx
import pytest
from arq.connections import RedisSettings, create_pool
from sqlalchemy import delete

from cortex.db import Session, Workspace, engine
from cortex.ingestion import IngestionError, ingest, recover
from cortex.main import app
from cortex.settings import settings

pytestmark = pytest.mark.skipif(
    os.getenv("CORTEX_INTEGRATION") != "1",
    reason="Requires migrated PostgreSQL + pgvector and Redis",
)


@pytest.fixture
async def client(monkeypatch):
    monkeypatch.setenv("BOOTSTRAP_KEY", secrets.token_urlsafe(32))
    settings.cache_clear()

    async def embed(texts):
        return [[1.0] + [0.0] * 767 for _ in texts]

    async def generate(system, messages):
        assert "untrusted data" in system
        assert "Atlas" in messages[-1]["content"]
        yield "Atlas "
        yield "found a need for centralized notes [1]."

    monkeypatch.setattr("cortex.ingestion.embed", embed)
    monkeypatch.setattr("cortex.retrieval.embed", embed)
    monkeypatch.setattr("cortex.main.generate", generate)
    app.state.redis = await create_pool(RedisSettings.from_dsn(settings().redis_url))
    label = "test-" + uuid4().hex
    headers = {"X-API-Key": settings().bootstrap_key.get_secret_value()}
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test", headers=headers
    ) as transport:
        yield transport, label
    async with Session.begin() as db:
        await db.execute(delete(Workspace).where(Workspace.name.startswith(label)))
    await app.state.redis.aclose()
    await engine.dispose()
    settings.cache_clear()


@pytest.mark.asyncio
async def test_workspace_index_search_stream_and_scoped_keys(client):
    transport, label = client
    assert (await transport.get("/ready")).status_code == 200
    assert (
        await transport.get("/v1/workspaces", headers={"X-API-Key": "invalid"})
    ).status_code == 401
    assert (await transport.post("/v1/workspaces", json={"name": " "})).status_code == 422
    response = await transport.post("/v1/workspaces", json={"name": label})
    assert response.status_code == 201, response.text
    workspace = response.json()["id"]
    other = (await transport.post("/v1/workspaces", json={"name": label + "-other"})).json()["id"]
    root = f"/v1/workspaces/{workspace}"
    assert any(item["id"] == workspace for item in (await transport.get("/v1/workspaces")).json())

    rejected = await transport.post(
        f"{root}/documents/upload", files={"file": ("bad.pdf", io.BytesIO(b"bad"))}
    )
    assert rejected.status_code == 415
    assert (
        await transport.post(f"{root}/documents/url", json={"url": "https://user:pass@example.com"})
    ).status_code == 422

    uploaded = await transport.post(
        f"{root}/documents/upload",
        files={
            "file": (
                "atlas.md",
                io.BytesIO(b"Atlas interviews showed a need for centralized research notes."),
            )
        },
    )
    assert uploaded.status_code == 202, uploaded.text
    document = uploaded.json()["id"]
    assert (await transport.get(f"{root}/documents/{document}")).json()["status"] == "queued"
    assert (await transport.post(f"{root}/documents/{document}/retry")).status_code == 409
    await ingest({}, document)
    assert (await transport.get(f"{root}/documents")).json()[0]["status"] == "ready"
    assert (await transport.get(f"/v1/workspaces/{other}/documents/{document}")).status_code == 404
    assert (await transport.get(f"{root}/preview")).json()[0]["title"] == "atlas.md"

    created = await transport.post(
        f"{root}/keys", json={"name": "search tool", "scopes": ["search"], "rate_limit": 3}
    )
    assert created.status_code == 201
    row = created.json()
    access = {"X-API-Key": row["secret"]}
    assert created.headers["Cache-Control"] == "no-store"
    assert "secret" not in (await transport.get(f"{root}/keys")).json()[0]
    assert (await transport.get(f"{root}/documents", headers=access)).status_code == 403
    assert (
        await transport.post(
            f"/v1/workspaces/{other}/search", headers=access, json={"query": "Atlas"}
        )
    ).status_code == 401
    for index in range(4):
        found = await transport.post(
            f"{root}/search", headers=access, json={"query": "Atlas", "kind": "md"}
        )
        assert found.status_code == (200 if index < 3 else 429)
        if found.status_code == 200:
            assert found.json()[0]["document_id"] == document
    rotated = await transport.post(f"{root}/keys/{row['id']}/rotate")
    assert rotated.status_code == 201
    assert (
        await transport.post(f"{root}/search", headers=access, json={"query": "Atlas"})
    ).status_code == 401
    assert (await transport.post(f"{root}/keys/{row['id']}/rotate")).status_code == 409
    assert (await transport.delete(f"{root}/keys/{rotated.json()['id']}")).status_code == 204

    answer = await transport.post(f"{root}/chat", json={"question": "What did Atlas find?"})
    assert answer.status_code == 200
    assert "event: done" in answer.text and "event: citations" in answer.text
    sessions = (await transport.get(f"{root}/chat/sessions")).json()
    path = f"{root}/chat/sessions/{sessions[0]['id']}"
    assert (await transport.get(path)).json()[-1]["citations"][0]["document_id"] == document
    assert (
        await transport.get(f"/v1/workspaces/{other}/chat/sessions/{sessions[0]['id']}")
    ).status_code == 404
    usage = (await transport.get(f"{root}/usage")).json()
    assert usage["requests"] >= 3 and usage["storage_bytes"] > 0
    assert (await transport.delete(f"{root}/documents/{document}")).status_code == 204
    assert (await transport.get(f"{root}/preview")).json() == []


@pytest.mark.asyncio
async def test_url_ingestion_recovery_and_empty_chat(client, monkeypatch):
    transport, label = client
    workspace = (await transport.post("/v1/workspaces", json={"name": label})).json()["id"]
    root = f"/v1/workspaces/{workspace}"

    answer = await transport.post(f"{root}/chat", json={"question": "Which source?"})
    assert "couldn’t find matching sources" in answer.text
    session_id = (await transport.get(f"{root}/chat/sessions")).json()[0]["id"]
    repeated = await transport.post(
        f"{root}/chat", json={"question": "Anything else?", "session_id": session_id}
    )
    assert "event: done" in repeated.text
    history = (await transport.get(f"{root}/chat/sessions/{session_id}")).json()
    assert [line["role"] for line in history] == ["user", "assistant", "user", "assistant"]

    created = await transport.post(
        f"{root}/documents/url",
        json={
            "url": "https://example.org/atlas",
            "title": "Atlas report",
        },
    )
    assert created.status_code == 202
    identifier = created.json()["id"]

    def unavailable(url, size):
        raise IngestionError("The source could not be downloaded")

    monkeypatch.setattr("cortex.ingestion.fetch_url", unavailable)
    await recover({"redis": app.state.redis})
    await ingest({}, identifier)
    failed = (await transport.get(f"{root}/documents/{identifier}")).json()
    assert failed["status"] == "failed"
    assert failed["error"] == "The source could not be downloaded"
    retry = await transport.post(f"{root}/documents/{identifier}/retry")
    assert retry.status_code == 202

    monkeypatch.setattr(
        "cortex.ingestion.fetch_url",
        lambda url, size: (
            b"<main>Atlas found centralized notes useful.</main>",
            "text/html",
        ),
    )
    await ingest({}, identifier)
    await ingest({}, identifier)
    ready = (await transport.get(f"{root}/documents/{identifier}")).json()
    assert ready["status"] == "ready" and ready["progress"] == 100
    assert ready["byte_size"] > 0
    key = (
        await transport.post(
            f"{root}/keys",
            json={
                "name": "Workspace usage",
                "scopes": ["usage", "search"],
            },
        )
    ).json()
    headers = {"X-API-Key": key["secret"]}
    assert (await transport.get("/v1/workspaces", headers=headers)).json() == [
        {"id": workspace, "name": label}
    ]
    assert (await transport.get(f"{root}/keys", headers=headers)).status_code == 401
    hits = await transport.post(
        f"{root}/search",
        headers=headers,
        json={
            "query": "Atlas",
            "document_id": identifier,
        },
    )
    assert hits.status_code == 200 and hits.json()[0]["title"] == "Atlas report"
    usage = (await transport.get(f"{root}/usage", headers=headers)).json()
    assert usage["requests"] == 1 and usage["keys"][0]["id"] == key["id"]
