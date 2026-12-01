import asyncio
import hashlib
import json
from collections import OrderedDict
from contextlib import suppress
from uuid import UUID

from cortex_native import Index, fuse
from redis.asyncio import Redis
from redis.exceptions import RedisError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from .db import Chunk, Document
from .providers import ProviderError, embed
from .schema import SearchHit, SearchInput
from .settings import settings

# Per-process, bounded cache. The signature changes on every successful reindex or deletion.
_cache: OrderedDict[tuple, Index] = OrderedDict()
_cache_lock = asyncio.Lock()
MAX_INDEX_CHUNKS = 12_000


def build_index(rows: list[tuple[UUID, str]]) -> Index:
    index = Index()
    for identifier, content in rows:
        index.add_document(str(identifier), content)
    return index


async def query_vector(redis: Redis, workspace_id: UUID, query: str) -> list[float] | None:
    config = settings()
    identity = json.dumps([config.embedding_provider, config.embedding_model, query])
    digest = hashlib.sha256(identity.encode()).hexdigest()
    key = f"cortex:embedding:{workspace_id}:{digest}"
    try:
        cached = await redis.get(key)
        if cached is not None:
            return json.loads(cached)
    except (RedisError, ValueError):
        pass
    try:
        vector = (await embed([query]))[0]
    except ProviderError:
        return None
    with suppress(RedisError):
        await redis.set(key, json.dumps(vector), ex=300)
    return vector


async def search(
    db: AsyncSession, workspace_id: UUID, request: SearchInput, redis: Redis
) -> list[SearchHit]:
    filters = [Document.workspace_id == workspace_id, Document.status == "ready"]
    if request.document_id:
        filters.append(Document.id == request.document_id)
    if request.kind:
        filters.append(Document.kind == request.kind)
    attached = Chunk.document_id == Document.id
    signature_rows = await db.execute(
        select(Document.id, Document.attempt).where(*filters).order_by(Document.id)
    )
    signature = (workspace_id, request.document_id, request.kind, tuple(signature_rows))
    async with _cache_lock:
        index = _cache.get(signature)
        if index is not None:
            _cache.move_to_end(signature)
    if index is None:
        rows = (
            await db.execute(
                select(Chunk.id, Chunk.content)
                .join(Document, attached)
                .where(*filters)
                .order_by(Document.created_at.desc(), Document.id, Chunk.position)
                .limit(MAX_INDEX_CHUNKS)
            )
        ).all()
        index = await asyncio.to_thread(build_index, rows)
        async with _cache_lock:
            _cache[signature] = index
            while len(_cache) > 4:
                _cache.popitem(last=False)
    candidate_count = max(60, 4 * request.limit)
    keyword = await asyncio.to_thread(index.search, request.query, candidate_count)
    vector = await query_vector(redis, workspace_id, request.query) if signature[-1] else None
    semantic = []
    if vector is not None:
        distance = Chunk.embedding.cosine_distance(vector)
        semantic = [
            (str(row.id), 1 - row.distance)
            for row in await db.execute(
                select(Chunk.id, distance.label("distance"))
                .join(Document, attached)
                .where(*filters)
                .order_by(distance)
                .limit(candidate_count)
            )
        ]
    ranked = await asyncio.to_thread(fuse, [keyword, semantic], request.limit)
    scores = {UUID(identifier): score for identifier, score in ranked}
    if not scores:
        return []
    rows = await db.execute(
        select(
            Chunk.id,
            Chunk.document_id,
            Chunk.position,
            Chunk.content,
            Document.title,
            Document.source_url,
        )
        .join(Document, attached)
        .where(*filters, Chunk.id.in_(scores))
    )
    hits = {row.id: SearchHit(**row._mapping, score=scores[row.id]) for row in rows}
    return [hits[identifier] for identifier in scores if identifier in hits]


async def storage(db: AsyncSession, workspace_id: UUID) -> int:
    return int(
        await db.scalar(
            select(func.coalesce(func.sum(Document.byte_size), 0)).where(
                Document.workspace_id == workspace_id
            )
        )
    )
