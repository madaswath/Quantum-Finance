"""import categorization rules for explicit user taxonomy mapping"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260924_0017"
down_revision = "20260924_0016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "import_categorization_rules" in inspector.get_table_names():
        return
    op.create_table(
        "import_categorization_rules",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.String(), nullable=False),
        sa.Column("pattern", sa.String(), nullable=False),
        sa.Column("match_type", sa.String(), nullable=False, server_default="contains"),
        sa.Column("match_field", sa.String(), nullable=False, server_default="merchant"),
        sa.Column("category_type", sa.String(), nullable=False, server_default="expense"),
        sa.Column("category_key", sa.String(), nullable=False),
        sa.Column("subcategory", sa.String(), nullable=False),
        sa.Column("priority", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id",
            "pattern",
            "category_key",
            "subcategory",
            name="uq_import_categorization_rules_user_pattern_pair",
        ),
    )
    op.create_index("ix_import_categorization_rules_user_id", "import_categorization_rules", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_import_categorization_rules_user_id", table_name="import_categorization_rules")
    op.drop_table("import_categorization_rules")
