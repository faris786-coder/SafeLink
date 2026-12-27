"""custom stock items and 4-level status scale

Revision ID: c3d4e5f6a7b8
Revises: a7b8c9d0e1f2
Create Date: 2026-12-27 18:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c3d4e5f6a7b8'
down_revision: Union[str, None] = 'a7b8c9d0e1f2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Phase 1: add custom_label, widen the item list to include CUSTOM, and
    # temporarily relax status to a plain string (dropping its CHECK
    # constraint) so existing AVAILABLE rows can be rewritten in phase 2
    # without violating the old 3-value constraint.
    with op.batch_alter_table('stock_items') as batch_op:
        batch_op.add_column(sa.Column('custom_label', sa.String(length=100), nullable=True))
        batch_op.drop_constraint('uq_stock_node_item', type_='unique')
        batch_op.alter_column(
            'item',
            existing_type=sa.Enum('O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS',
                                   'OXYGEN', 'BEDS', name='stockitemtype', native_enum=False, length=10),
            type_=sa.Enum('O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS',
                           'OXYGEN', 'BEDS', 'CUSTOM', name='stockitemtype', native_enum=False, length=10),
        )
        batch_op.alter_column(
            'status',
            existing_type=sa.Enum('AVAILABLE', 'LOW', 'DEPLETED', name='stockstatus', native_enum=False, length=20),
            type_=sa.String(length=20),
        )

    # Phase 2: rewrite the legacy 3-level value onto the new 4-level scale.
    op.execute("UPDATE stock_items SET status = 'HIGH' WHERE status = 'AVAILABLE'")

    # Phase 3: re-apply status's CHECK constraint with the final 4 values,
    # and the widened unique constraint so one node can report many
    # distinctly-named custom items (custom_label is null for fixed items,
    # so existing rows are unaffected).
    with op.batch_alter_table('stock_items') as batch_op:
        batch_op.alter_column(
            'status',
            existing_type=sa.String(length=20),
            type_=sa.Enum('HIGH', 'MEDIUM', 'LOW', 'DEPLETED', name='stockstatus', native_enum=False, length=20),
        )
        batch_op.create_unique_constraint('uq_stock_node_item_label', ['node_id', 'item', 'custom_label'])


def downgrade() -> None:
    with op.batch_alter_table('stock_items') as batch_op:
        batch_op.drop_constraint('uq_stock_node_item_label', type_='unique')
        batch_op.alter_column(
            'status',
            existing_type=sa.Enum('HIGH', 'MEDIUM', 'LOW', 'DEPLETED', name='stockstatus', native_enum=False, length=20),
            type_=sa.String(length=20),
        )

    op.execute("UPDATE stock_items SET status = 'AVAILABLE' WHERE status IN ('HIGH', 'MEDIUM')")
    op.execute("DELETE FROM stock_items WHERE item = 'CUSTOM'")

    with op.batch_alter_table('stock_items') as batch_op:
        batch_op.alter_column(
            'status',
            existing_type=sa.String(length=20),
            type_=sa.Enum('AVAILABLE', 'LOW', 'DEPLETED', name='stockstatus', native_enum=False, length=20),
        )
        batch_op.alter_column(
            'item',
            existing_type=sa.Enum('O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS',
                                   'OXYGEN', 'BEDS', 'CUSTOM', name='stockitemtype', native_enum=False, length=10),
            type_=sa.Enum('O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS',
                           'OXYGEN', 'BEDS', name='stockitemtype', native_enum=False, length=10),
        )
        batch_op.create_unique_constraint('uq_stock_node_item', ['node_id', 'item'])
        batch_op.drop_column('custom_label')
