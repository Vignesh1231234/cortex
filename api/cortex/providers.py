import json
import math
from collections.abc import AsyncIterator, Sequence

import httpx

from .settings import settings


class ProviderError(RuntimeError):
    pass


async def embed(texts: Sequence[str]) -> list[list[float]]:
    config = settings()
    if not texts:
        return []
    if config.embedding_provider == "local":
        endpoint = f"{config.local_base_url.rstrip('/')}/api/embed"
        body = {"model": config.embedding_model, "input": list(texts)}
        headers = {}
    else:
        endpoint = f"{config.openai_base_url.rstrip('/')}/embeddings"
        body = {
            "model": config.embedding_model,
            "input": list(texts),
            "dimensions": config.embedding_dimensions,
        }
        headers = {"Authorization": f"Bearer {config.openai_api_key.get_secret_value()}"}
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(70, connect=5)) as client:
            response = await client.post(endpoint, json=body, headers=headers)
            response.raise_for_status()
            data = response.json()
        vectors = (
            data["embeddings"]
            if config.embedding_provider == "local"
            else [row["embedding"] for row in sorted(data["data"], key=lambda row: row["index"])]
        )
        if len(vectors) != len(texts) or any(
            len(vector) != config.embedding_dimensions
            or not all(math.isfinite(x) for x in vector)
            or not any(vector)
            for vector in vectors
        ):
            raise ProviderError("Embedding provider returned invalid vectors")
        return vectors
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise ProviderError("Embedding provider unavailable or misconfigured") from error


async def json_events(response: httpx.Response) -> AsyncIterator[dict]:
    async for line in response.aiter_lines():
        if line.startswith("data: "):
            value = line[6:]
            if value == "[DONE]":
                return
            yield json.loads(value)


async def generate(system: str, messages: list[dict[str, str]]) -> AsyncIterator[str]:
    config = settings()
    headers: dict[str, str] = {}
    if config.chat_provider == "anthropic":
        endpoint = "https://api.anthropic.com/v1/messages"
        headers = {
            "x-api-key": config.anthropic_api_key.get_secret_value(),
            "anthropic-version": "2023-06-01",
        }
        body = {
            "model": config.chat_model,
            "system": system,
            "messages": messages,
            "max_tokens": 2048,
            "stream": True,
        }
    else:
        base = (
            config.openai_base_url
            if config.chat_provider == "openai"
            else (f"{config.local_base_url.rstrip('/')}/v1")
        )
        endpoint = f"{base.rstrip('/')}/chat/completions"
        if config.chat_provider == "openai":
            headers["Authorization"] = f"Bearer {config.openai_api_key.get_secret_value()}"
        body = {
            "model": config.chat_model,
            "messages": [
                {"role": "system", "content": system},
                *messages,
            ],
            "max_tokens": 2048,
            "stream": True,
        }
    try:
        async with (
            httpx.AsyncClient(timeout=httpx.Timeout(100, connect=5)) as client,
            client.stream("POST", endpoint, json=body, headers=headers) as response,
        ):
            response.raise_for_status()
            async for event in json_events(response):
                if event.get("type") == "error" or "error" in event:
                    raise ProviderError("The language model stopped the response")
                if config.chat_provider == "anthropic":
                    token = (event.get("delta") or {}).get("text")
                else:
                    choices = event.get("choices") or []
                    token = (choices[0].get("delta") or {}).get("content") if choices else None
                if isinstance(token, str) and token:
                    yield token
    except (httpx.HTTPError, ValueError) as error:
        raise ProviderError("Language model provider unavailable or misconfigured") from error
