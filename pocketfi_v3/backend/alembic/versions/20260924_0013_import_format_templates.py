"""import format templates for remembered column mappings"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260924_0013"
down_revision = "20260921_0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "import_format_templates" in inspector.get_table_names():
        return
    op.create_table(
        "import_format_templates",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.String(), nullable=False),
        sa.Column("display_name", sa.String(), nullable=True),
        sa.Column("header_signature", sa.String(), nullable=False),
        sa.Column("header_labels_json", sa.Text(), nullable=False),
        sa.Column("institution", sa.String(), nullable=True),
        sa.Column("document_type", sa.String(), nullable=False, server_default="bank_transactions"),
        sa.Column("column_mapping_json", sa.Text(), nullable=False),
        sa.Column("parser_version", sa.String(), nullable=False, server_default="1"),
        sa.Column("date_format_hint", sa.String(), nullable=True),
        sa.Column("amount_representation", sa.String(), nullable=True),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "header_signature", name="uq_import_format_templates_user_signature"),
    )
    op.create_index("ix_import_format_templates_user_id", "import_format_templates", ["user_id"], unique=False)
    op.create_index(
        "ix_import_format_templates_header_signature",
        "import_format_templates",
        ["header_signature"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_import_format_templates_header_signature", table_name="import_format_templates")
    op.drop_index("ix_import_format_templates_user_id", table_name="import_format_templates")
    op.drop_table("import_format_templates")
