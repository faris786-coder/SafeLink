"""add nodes table, rename responder role to clinic, add courier role

Revision ID: 03f53c1a5743
Revises: 2f3f40bb6891
Create Date: 2026-12-26 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import app.core.types


revision: str = '03f53c1a5743'
down_revision: Union[str, None] = '2f3f40bb6891'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'nodes',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('lat', sa.Float(), nullable=False),
        sa.Column('lng', sa.Float(), nullable=False),
        sa.Column('contact_phone', sa.String(length=32), nullable=True),
        sa.Column('public_key', sa.String(length=128), nullable=True),
        sa.Column('created_at', app.core.types.UTCDateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    # UserRole.RESPONDER is renamed to UserRole.CLINIC, and UserRole.COURIER is
    # new. The role column has no DB-level CHECK constraint (SQLAlchemy's
    # Enum(create_constraint=False) default), so this is a pure data rename.
    op.execute("UPDATE users SET role = 'CLINIC' WHERE role = 'RESPONDER'")


def downgrade() -> None:
    op.execute("UPDATE users SET role = 'RESPONDER' WHERE role = 'CLINIC'")
    op.execute("UPDATE users SET role = 'VIEWER' WHERE role = 'COURIER'")
    op.drop_table('nodes')
