from datetime import UTC, datetime, timedelta

from sqlalchemy import Date, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from .auth import Principal
from .db import Document, Session, UsageEvent
from .retrieval import storage
from .schema import KeyCount, QueryCount, UsagePoint, UsageView


async def record(
    principal: Principal, route: str, elapsed_ms: int, tokens: int = 0, query: str | None = None
) -> None:
    async with Session.begin() as db:
        db.add(
            UsageEvent(
                workspace_id=principal.workspace_id,
                key_id=principal.key_id,
                route=route[:80],
                latency_ms=elapsed_ms,
                tokens=tokens,
                query=query[:300] if query else None,
            )
        )


async def summarize(db: AsyncSession, principal: Principal) -> UsageView:
    today = datetime.now(UTC).date()
    first = today - timedelta(days=13)
    event = UsageEvent
    day = cast(func.timezone("UTC", event.created_at), Date)
    where = [event.workspace_id == principal.workspace_id, day >= first]
    if principal.key_id:
        where.append(event.key_id == principal.key_id)
    totals = (
        await db.execute(
            select(
                func.count(),
                func.coalesce(func.sum(event.tokens), 0),
                func.percentile_cont(0.50).within_group(event.latency_ms),
                func.percentile_cont(0.95).within_group(event.latency_ms),
            ).where(*where)
        )
    ).one()
    graph = {
        row[0]: (row[1], row[2], round(row[3] or 0))
        for row in await db.execute(
            select(
                day,
                func.count(),
                func.coalesce(func.sum(event.tokens), 0),
                func.percentile_cont(0.95).within_group(event.latency_ms),
            )
            .where(*where)
            .group_by(day)
        )
    }
    days = [first + timedelta(days=i) for i in range(14)]
    added = cast(func.timezone("UTC", Document.created_at), Date)
    sources = dict(
        (source_day, total)
        for source_day, total in await db.execute(
            select(added, func.sum(Document.byte_size))
            .where(Document.workspace_id == principal.workspace_id, added >= first)
            .group_by(added)
        )
    )
    queries = await db.execute(
        select(event.query, func.count().label("total"))
        .where(*where, event.query.is_not(None))
        .group_by(event.query)
        .order_by(func.count().desc(), event.query)
        .limit(8)
    )
    keys = await db.execute(
        select(event.key_id, func.count())
        .where(*where, event.key_id.is_not(None))
        .group_by(event.key_id)
    )
    return UsageView(
        requests=totals[0],
        tokens=totals[1],
        p50_ms=round(totals[2] or 0),
        p95_ms=round(totals[3] or 0),
        storage_bytes=await storage(db, principal.workspace_id),
        days=[
            UsagePoint(
                date=day.isoformat(),
                requests=graph.get(day, (0, 0, 0))[0],
                tokens=graph.get(day, (0, 0, 0))[1],
                p95_ms=graph.get(day, (0, 0, 0))[2],
                source_bytes=sources.get(day, 0),
            )
            for day in days
        ],
        top_queries=[QueryCount(query=q, count=n) for q, n in queries],
        keys=[KeyCount(id=key, requests=n) for key, n in keys],
    )
