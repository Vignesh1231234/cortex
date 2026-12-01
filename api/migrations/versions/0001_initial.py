"""Create CORTEX's PostgreSQL schema."""

import pgvector.sqlalchemy
import sqlalchemy as sa
from alembic import op

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def identifier():
    return sa.Column("id", sa.Uuid(), nullable=False, primary_key=True)


def created():
    return sa.Column(
        "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
    )


def ref(column: str, table: str, ondelete: str = "CASCADE", nullable: bool = False):
    return sa.Column(
        column, sa.Uuid(), sa.ForeignKey(f"{table}.id", ondelete=ondelete), nullable=nullable
    )


def upgrade():
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.create_table(
        "users", identifier(), created(), sa.Column("name", sa.String(120), nullable=False)
    )
    op.create_table(
        "workspaces",
        identifier(),
        created(),
        ref("owner_id", "users"),
        sa.Column("name", sa.String(120), nullable=False),
    )
    op.create_table(
        "documents",
        identifier(),
        created(),
        ref("workspace_id", "workspaces"),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("kind", sa.String(12), nullable=False),
        sa.Column("source_url", sa.Text()),
        sa.Column("payload", sa.LargeBinary()),
        sa.Column("byte_size", sa.BigInteger(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("progress", sa.Integer(), nullable=False),
        sa.Column("error", sa.String(300)),
        sa.Column("attempt", sa.Integer(), nullable=False),
        sa.Column("lease_until", sa.DateTime(timezone=True)),
    )
    op.create_table(
        "chunks",
        identifier(),
        ref("document_id", "documents"),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("embedding", pgvector.sqlalchemy.Vector(768), nullable=False),
        sa.UniqueConstraint("document_id", "position"),
    )
    op.create_table(
        "api_keys",
        identifier(),
        created(),
        ref("workspace_id", "workspaces"),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("prefix", sa.String(16), nullable=False),
        sa.Column("digest", sa.String(64), nullable=False, unique=True),
        sa.Column("scopes", sa.JSON(), nullable=False),
        sa.Column("rate_limit", sa.Integer(), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
    )
    op.create_table(
        "usage_events",
        identifier(),
        created(),
        ref("workspace_id", "workspaces"),
        ref("key_id", "api_keys", "SET NULL", nullable=True),
        sa.Column("route", sa.String(80), nullable=False),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("tokens", sa.Integer(), nullable=False),
        sa.Column("query", sa.String(300)),
    )
    op.create_table(
        "chat_sessions",
        identifier(),
        created(),
        ref("workspace_id", "workspaces"),
        sa.Column("title", sa.String(120), nullable=False),
    )
    op.create_table(
        "messages",
        identifier(),
        created(),
        ref("session_id", "chat_sessions"),
        sa.Column("role", sa.String(16), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("citations", sa.JSON(), nullable=False),
    )
    for table, column in (
        ("workspaces", "owner_id"),
        ("documents", "workspace_id"),
        ("chunks", "document_id"),
        ("api_keys", "workspace_id"),
        ("usage_events", "workspace_id"),
        ("chat_sessions", "workspace_id"),
        ("messages", "session_id"),
    ):
        op.create_index(f"ix_{table}_{column}", table, [column])
    op.create_index(
        "ix_chunks_embedding_hnsw",
        "chunks",
        ["embedding"],
        postgresql_using="hnsw",
        postgresql_ops={"embedding": "vector_cosine_ops"},
    )
    op.create_index("ix_usage_workspace_created", "usage_events", ["workspace_id", "created_at"])


def downgrade():
    for table in (
        "messages",
        "chat_sessions",
        "usage_events",
        "api_keys",
        "chunks",
        "documents",
        "workspaces",
        "users",
    ):
        op.drop_table(table)
