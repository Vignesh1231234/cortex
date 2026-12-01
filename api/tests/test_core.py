import asyncio
import json
import socket
from email.message import Message
from io import BytesIO

import httpx
import pytest
from cortex_native import Index, chunk_text

from cortex.auth import check_owner, digest, new_token
from cortex.ingestion import IngestionError, extract, fetch_url, public_addresses
from cortex.main import app, sse
from cortex.providers import ProviderError, embed, generate, json_events
from cortex.settings import settings


def test_key_entropy_and_hash():
    keys = {new_token() for _ in range(100)}
    assert len(keys) == 100
    assert all(key.startswith("ctx_") and len(key) == 47 for key in keys)
    assert len(digest(next(iter(keys)))) == 64


def test_owner_key(monkeypatch):
    monkeypatch.setenv("BOOTSTRAP_KEY", "test-only-owner-key-" + "d" * 32)
    settings.cache_clear()
    try:
        check_owner("test-only-owner-key-" + "d" * 32)
        with pytest.raises(Exception, match="valid owner key"):
            check_owner("invalid")
    finally:
        settings.cache_clear()


def test_native_wheel_and_snapshot(tmp_path):
    index = Index()
    index.add_document("atlas", "research sprint", [1.0, 0.0])
    index.add_document("other", "architecture", [0.0, 1.0])
    assert index.hybrid_search("research", [1.0, 0.0], 1)[0][0] == "atlas"
    target = str(tmp_path / "index.json")
    index.save(target)
    assert Index.load(target).search("sprint", 1)[0][0] == "atlas"
    assert chunk_text("alpha beta gamma delta.", 2, 1) == [
        "alpha beta",
        "beta gamma",
        "gamma delta.",
    ]
    with pytest.raises(ValueError):
        chunk_text("a b", 1, 1)


def test_url_policy_blocks_local_destinations(monkeypatch):
    lookups = []

    def lookup(host, port, **kwargs):
        lookups.append(host)
        return [(socket.AF_INET, socket.SOCK_STREAM, 0, "", ("127.0.0.1", port))]

    monkeypatch.setattr(socket, "getaddrinfo", lookup)
    with pytest.raises(IngestionError, match="public source"):
        public_addresses("example.org", 443)
    with pytest.raises(IngestionError, match="public source"):
        fetch_url("https://example.org", 1024)
    with pytest.raises(IngestionError, match="Custom URL ports"):
        fetch_url("https://example.org:8080", 1024)
    with pytest.raises(IngestionError, match="HTTP"):
        fetch_url("file:///sensitive.txt", 1024)
    assert lookups == ["example.org", "example.org"]


def test_download_redirects_to_another_validated_public_address(monkeypatch):
    resolutions = []
    requests = []

    def resolve(host, port):
        resolutions.append((host, port))
        return ["93.184.216.34"]

    class FixtureResponse:
        def __init__(self, status, headers, body):
            self.status = status
            self.headers = Message()
            for name, value in headers.items():
                self.headers[name] = value
            self.body = BytesIO(body)

        def getheader(self, name, default=None):
            return self.headers.get(name, default)

        def read1(self, size):
            return self.body.read(size)

    responses = iter(
        [
            FixtureResponse(302, {"Location": "http://second.example/research?q=atlas"}, b""),
            FixtureResponse(200, {"Content-Type": "text/plain"}, b"Atlas notes"),
            FixtureResponse(200, {"Content-Type": "text/plain"}, b"A" * 40),
            FixtureResponse(200, {"Content-Type": "application/zip"}, b"archive"),
        ]
    )

    class FixtureConnection:
        def __init__(self, address, port, timeout):
            self.address = address

        def request(self, method, path, headers):
            requests.append((self.address, method, path, headers["Host"]))

        def getresponse(self):
            return next(responses)

        def close(self):
            return None

    monkeypatch.setattr("cortex.ingestion.public_addresses", resolve)
    monkeypatch.setattr("cortex.ingestion.http.client.HTTPConnection", FixtureConnection)
    assert fetch_url("http://first.example/start", 20) == (b"Atlas notes", "text/plain")
    assert resolutions == [("first.example", 80), ("second.example", 80)]
    assert requests[-1] == ("93.184.216.34", "GET", "/research?q=atlas", "second.example")
    with pytest.raises(IngestionError, match="upload size"):
        fetch_url("http://second.example/big", 20)
    with pytest.raises(IngestionError, match="did not return"):
        fetch_url("http://second.example/zip", 20)


def test_extract_and_limits():
    assert (
        extract(b"<main> Atlas <script>private</script> research </main>", "html", 150)
        == "Atlas research"
    )
    assert extract("café".encode(), "md", 10) == "café"
    with pytest.raises(IngestionError, match="size"):
        extract(b"over the limit", "txt", 3)
    with pytest.raises(IngestionError, match="UTF-8"):
        extract(b"\xff", "txt", 1024)
    with pytest.raises(IngestionError, match="No searchable"):
        extract(b" ", "txt", 1024)
    with pytest.raises(IngestionError, match="PDF"):
        extract(b"invalid PDF", "pdf", 1024)


def test_sse_utf8_and_openapi():
    event = sse("token", {"text": "café"})
    assert event == 'event: token\ndata: {"text": "café"}\n\n'
    assert (
        "text/event-stream"
        in app.openapi()["paths"]["/v1/workspaces/{workspace_id}/chat"]["post"]["responses"]["200"][
            "content"
        ]
    )


@pytest.mark.asyncio
async def test_health_and_request_id():
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/health")
        assert response.json() == {"status": "ok"}
        assert len(response.headers["X-Request-ID"]) == 32


@pytest.mark.asyncio
async def test_stream_parser():
    response = httpx.Response(200, text='event: message\ndata: {"text":"hello"}\n\ndata: [DONE]\n')
    assert [item async for item in json_events(response)] == [{"text": "hello"}]


@pytest.mark.asyncio
@pytest.mark.parametrize("provider", ["local", "openai", "anthropic"])
async def test_chat_provider_adapters(monkeypatch, provider):
    config = settings().model_copy(update={"chat_provider": provider})
    monkeypatch.setattr("cortex.providers.settings", lambda: config)
    original = httpx.AsyncClient

    def handler(request):
        body = json.loads(request.content)
        assert body["stream"] is True
        if provider == "anthropic":
            assert request.url.path == "/v1/messages"
            payload = {"type": "content_block_delta", "delta": {"text": "hello"}}
        else:
            assert request.url.path.endswith("/chat/completions")
            payload = {"choices": [{"delta": {"content": "hello"}}]}
        return httpx.Response(200, text=f"data: {json.dumps(payload)}\n\ndata: [DONE]\n")

    monkeypatch.setattr(
        "cortex.providers.httpx.AsyncClient",
        lambda **kwargs: original(transport=httpx.MockTransport(handler)),
    )
    assert [
        word async for word in generate("instructions", [{"role": "user", "content": "test"}])
    ] == ["hello"]


@pytest.mark.asyncio
@pytest.mark.parametrize("provider", ["local", "openai"])
async def test_embedding_adapters(monkeypatch, provider):
    config = settings().model_copy(update={"embedding_provider": provider})
    monkeypatch.setattr("cortex.providers.settings", lambda: config)
    original = httpx.AsyncClient

    def handler(request):
        texts = json.loads(request.content)["input"]
        if texts == ["invalid"]:
            return httpx.Response(200, json={})
        vectors = [[1.0] + [0.0] * 767 for _ in texts]
        if provider == "local":
            return httpx.Response(200, json={"embeddings": vectors})
        return httpx.Response(
            200,
            json={"data": [{"index": i, "embedding": vector} for i, vector in enumerate(vectors)]},
        )

    monkeypatch.setattr(
        "cortex.providers.httpx.AsyncClient",
        lambda **kwargs: original(transport=httpx.MockTransport(handler)),
    )
    assert await embed([]) == []
    result = await asyncio.gather(embed(["atlas"]), embed(["discovery"]))
    assert all(len(batch[0]) == 768 for batch in result)
    with pytest.raises(ProviderError):
        await embed(["invalid"])
