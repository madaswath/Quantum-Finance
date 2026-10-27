"""import merchant rules for user category overrides"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260924_0016"
down_revision = "20260924_0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "import_merchant_rules" in inspector.get_table_names():
        return
    op.create_table(
        "import_merchant_rules",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.String(), nullable=False),
        sa.Column("pattern", sa.String(), nullable=False),
        sa.Column("match_type", sa.String(), nullable=False, server_default="contains"),
        sa.Column("match_field", sa.String(), nullable=False, server_default="merchant"),
        sa.Column("category", sa.String(), nullable=False),
        sa.Column("subcategory", sa.String(), nullable=True),
        sa.Column("merchant_label", sa.String(), nullable=True),
        sa.Column("priority", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "pattern", "category", name="uq_import_merchant_rules_user_pattern_cat"),
    )
    op.create_index("ix_import_merchant_rules_user_id", "import_merchant_rules", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_import_merchant_rules_user_id", table_name="import_merchant_rules")
    op.drop_table("import_merchant_rules")
