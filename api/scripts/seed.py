import asyncio
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from cortex.db import Document, Session, User, Workspace
from cortex.ingestion import ingest
from cortex.main import OWNER_ID
from cortex.settings import settings

DEMO_ID = UUID("bb9f0c54-90a0-479b-bb2c-4fed256be394")
DATA = {
    "Atlas research brief.md": (
        "Atlas participants struggled to find decisions across scattered documents. "
        "The research and design teams will pilot a workspace for centralized notes and cited decisions."
    ),
    "Hybrid retrieval guide.txt": (
        "BM25 ranks exact keyword matches, while vector similarity finds conceptually related passages. "
        "Reciprocal rank fusion combines the ranked lists without comparing their scores."
    ),
    "Engineering decision log.md": (
        "The backend will use asynchronous uploads, PostgreSQL with pgvector, and local "
        "embeddings by default. Generated factual answers should cite their source passages."
    ),
}


async def seed():
    async with Session.begin() as db:
        await db.execute(
            insert(User)
            .values(id=OWNER_ID, name=settings().owner_name)
            .on_conflict_do_nothing(index_elements=[User.id])
        )
        await db.execute(
            insert(Workspace)
            .values(id=DEMO_ID, owner_id=OWNER_ID, name="Cortex samples")
            .on_conflict_do_nothing(index_elements=[Workspace.id])
        )
        existing = set(
            await db.scalars(select(Document.title).where(Document.workspace_id == DEMO_ID))
        )
        rows = [
            Document(
                workspace_id=DEMO_ID,
                title=name,
                kind=name.rsplit(".", 1)[-1],
                payload=body.encode(),
                byte_size=len(body.encode()),
            )
            for name, body in DATA.items()
            if name not in existing
        ]
        db.add_all(rows)
        await db.flush()
        identifiers = [row.id for row in rows]
    for identifier in identifiers:
        await ingest({}, str(identifier))
    print(f"Sample workspace: {DEMO_ID}; new documents: {len(identifiers)}")


if __name__ == "__main__":
    asyncio.run(seed())
