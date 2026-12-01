from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class Record(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120, examples=["Research"])


class WorkspaceView(Record):
    id: UUID
    name: str


class DocumentView(Record):
    id: UUID
    title: str
    kind: str
    source_url: str | None
    byte_size: int
    status: str
    progress: int
    error: str | None
    created_at: datetime


class UrlCreate(BaseModel):
    url: HttpUrl
    title: str | None = Field(None, min_length=1, max_length=255)


Scope = Literal["documents:read", "documents:write", "search", "chat", "usage"]


class KeyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    scopes: list[Scope] = Field(min_length=1, max_length=5)
    rate_limit: int = Field(60, ge=1, le=600)


class KeyView(Record):
    id: UUID
    name: str
    prefix: str
    scopes: list[Scope]
    rate_limit: int
    created_at: datetime
    revoked_at: datetime | None


class KeyCreated(KeyView):
    secret: str


class SearchInput(BaseModel):
    query: str = Field(min_length=1, max_length=2000, examples=["What was decided?"])
    limit: int = Field(10, ge=1, le=40)
    document_id: UUID | None = None
    kind: Literal["pdf", "txt", "md", "url"] | None = None


class SearchHit(BaseModel):
    id: UUID
    document_id: UUID
    title: str
    source_url: str | None
    position: int
    content: str
    score: float


class PreviewItem(BaseModel):
    id: UUID
    title: str
    text: str


class ChatInput(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    session_id: UUID | None = None


class Citation(SearchHit):
    number: int


class SessionView(Record):
    id: UUID
    title: str
    created_at: datetime


class MessageView(Record):
    role: str
    content: str
    citations: list[Citation]
    created_at: datetime


class UsagePoint(BaseModel):
    date: str
    requests: int
    tokens: int
    p95_ms: int
    source_bytes: int


class QueryCount(BaseModel):
    query: str
    count: int


class KeyCount(BaseModel):
    id: UUID
    requests: int


class UsageView(BaseModel):
    requests: int
    tokens: int
    p50_ms: int
    p95_ms: int
    storage_bytes: int
    days: list[UsagePoint]
    top_queries: list[QueryCount]
    keys: list[KeyCount]
