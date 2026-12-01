import hashlib
import hmac
import secrets
import time
import uuid
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .db import ApiKey, Workspace, session
from .settings import settings

Db = Annotated[AsyncSession, Depends(session, scope="function")]
KeyHeader = Annotated[str | None, Header(alias="X-API-Key")]

RATE_LIMIT = """
local key = KEYS[1]
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', key, '-inf', now - 60000)
if redis.call('ZCARD', key) >= tonumber(ARGV[2]) then return 0 end
redis.call('ZADD', key, now, ARGV[3])
redis.call('PEXPIRE', key, 60000)
return 1
"""


@dataclass(frozen=True)
class Principal:
    workspace_id: uuid.UUID
    key_id: uuid.UUID | None


def digest(secret: str) -> str:
    return hashlib.sha256(secret.encode()).hexdigest()


def new_token() -> str:
    return "ctx_" + secrets.token_urlsafe(32)


def check_owner(key: KeyHeader = None) -> None:
    master = settings().bootstrap_key.get_secret_value()
    if len(master) < 32 or not key or not hmac.compare_digest(digest(key), digest(master)):
        raise HTTPException(401, "A valid owner key is required")


def authorize(scope: str):
    async def dependency(
        workspace_id: uuid.UUID, request: Request, db: Db, key: KeyHeader = None
    ) -> Principal:
        if not key or len(key) > 512:
            raise HTTPException(401, "Missing or invalid API key")
        master = settings().bootstrap_key.get_secret_value()
        if len(master) >= 32 and hmac.compare_digest(digest(key), digest(master)):
            if await db.get(Workspace, workspace_id) is None:
                raise HTTPException(404, "Workspace not found")
            principal = Principal(workspace_id, None)
            bucket, limit = f"owner:{workspace_id}", 180
        else:
            record = await db.scalar(
                select(ApiKey).where(
                    ApiKey.digest == digest(key),
                    ApiKey.revoked_at.is_(None),
                )
            )
            if record is None or record.workspace_id != workspace_id:
                raise HTTPException(401, "Invalid API key for this workspace")
            if scope not in record.scopes:
                raise HTTPException(403, "API key lacks the required scope")
            principal = Principal(workspace_id, record.id)
            bucket, limit = str(record.id), record.rate_limit
        now = int(time.time() * 1000)
        redis = request.app.state.redis
        if not await redis.eval(
            RATE_LIMIT, 1, f"cortex:rate:{bucket}", now, limit, uuid.uuid4().hex
        ):
            raise HTTPException(429, "API key rate limit exceeded", headers={"Retry-After": "60"})
        request.state.principal = principal
        return principal

    return dependency
