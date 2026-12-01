"""Persist a stable conversation order when timestamps are equal."""

import sqlalchemy as sa
from alembic import op

revision = "0002_message_positions"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("messages", sa.Column("position", sa.Integer(), nullable=True))
    op.execute("""
        WITH ordered AS (
            SELECT id, row_number() OVER (
                PARTITION BY session_id ORDER BY created_at, role DESC, id
            ) - 1 AS position
            FROM messages
        )
        UPDATE messages SET position = ordered.position
        FROM ordered WHERE messages.id = ordered.id
    """)
    op.alter_column("messages", "position", nullable=False)
    op.create_unique_constraint("uq_message_position", "messages", ["session_id", "position"])


def downgrade():
    op.drop_constraint("uq_message_position", "messages", type_="unique")
    op.drop_column("messages", "position")
