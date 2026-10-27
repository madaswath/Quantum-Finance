"""transaction_nature column on transactions"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260924_0014"
down_revision = "20260924_0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "transactions" not in inspector.get_table_names():
        return
    cols = {c["name"] for c in inspector.get_columns("transactions")}
    if "transaction_nature" not in cols:
        op.add_column("transactions", sa.Column("transaction_nature", sa.String(), nullable=True))
        op.create_index("ix_transactions_transaction_nature", "transactions", ["transaction_nature"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_transactions_transaction_nature", table_name="transactions")
    op.drop_column("transactions", "transaction_nature")
