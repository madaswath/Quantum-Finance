"""User-owned scheme code and the date a holding value was saved.

Revision ID: 20261027_0028
Revises: 20261027_0027
Create Date: 2026-10-27
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "20261027_0028"
down_revision: Union[str, None] = "20261027_0027"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _add_column_if_missing(table: str, column: sa.Column) -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if table not in inspector.get_table_names():
        return
    names = {col["name"] for col in inspector.get_columns(table)}
    if column.name not in names:
        op.add_column(table, column)


def upgrade() -> None:
    _add_column_if_missing("assets", sa.Column("scheme_code", sa.String(), nullable=True))
    _add_column_if_missing("assets", sa.Column("value_recorded_on", sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column("assets", "value_recorded_on")
    op.drop_column("assets", "scheme_code")
