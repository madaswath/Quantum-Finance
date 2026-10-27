"""categorization rule learning metadata"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260924_0018"
down_revision = "20260924_0017"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    cols = {c["name"] for c in inspector.get_columns("import_categorization_rules")}
    if "transaction_nature" not in cols:
        op.add_column("import_categorization_rules", sa.Column("transaction_nature", sa.String(), nullable=True))
    if "source" not in cols:
        op.add_column(
            "import_categorization_rules",
            sa.Column("source", sa.String(), nullable=False, server_default="manual"),
        )


def downgrade() -> None:
    op.drop_column("import_categorization_rules", "source")
    op.drop_column("import_categorization_rules", "transaction_nature")
