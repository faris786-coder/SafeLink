"""add stock_items table

Revision ID: a00b4cdca6b9
Revises: 03f53c1a5743
Create Date: 2026-12-26 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import app.core.types


revision: str = 'a00b4cdca6b9'
down_revision: Union[str, None] = '03f53c1a5743'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'stock_items',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('node_id', sa.String(length=36), nullable=False),
        sa.Column(
            'item',
            sa.Enum('O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS',
                    'OXYGEN', 'BEDS', name='stockitemtype', native_enum=False, length=10),
            nullable=False,
        ),
        sa.Column(
            'status',
            sa.Enum('AVAILABLE', 'LOW', 'DEPLETED', name='stockstatus', native_enum=False, length=20),
            nullable=False,
        ),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('reported_by', sa.String(length=36), nullable=True),
        sa.Column('updated_at', app.core.types.UTCDateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['node_id'], ['nodes.id'], ),
        sa.ForeignKeyConstraint(['reported_by'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('node_id', 'item', name='uq_stock_node_item'),
    )


def downgrade() -> None:
    op.drop_table('stock_items')
