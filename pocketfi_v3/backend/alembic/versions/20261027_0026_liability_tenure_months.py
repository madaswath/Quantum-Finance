"""Term-loan tenure in months.

Revision ID: 20261027_0026
Revises: 20261026_0025
Create Date: 2026-10-27
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "20261027_0026"
down_revision: Union[str, None] = "20261026_0025"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    names = {col["name"] for col in inspector.get_columns("liabilities")}
    if "tenure_months" not in names:
        op.add_column("liabilities", sa.Column("tenure_months", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("liabilities", "tenure_months")
