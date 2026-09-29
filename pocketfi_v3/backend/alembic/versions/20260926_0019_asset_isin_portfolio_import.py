"""Asset ISIN/symbol + portfolio import commit idempotency"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260926_0019"
down_revision = "20260924_0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    asset_tables = inspector.get_table_names()
    cols = {c["name"] for c in inspector.get_columns("assets")} if "assets" in asset_tables else set()
    asset_indexes = (
        {idx["name"] for idx in inspector.get_indexes("assets")} if "assets" in asset_tables else set()
    )
    if "isin" not in cols:
        op.add_column("assets", sa.Column("isin", sa.String(), nullable=True))
    if "symbol" not in cols:
        op.add_column("assets", sa.Column("symbol", sa.String(), nullable=True))
    if "ix_assets_isin" not in asset_indexes:
        op.create_index("ix_assets_isin", "assets", ["isin"], unique=False)
    if "ix_assets_symbol" not in asset_indexes:
        op.create_index("ix_assets_symbol", "assets", ["symbol"], unique=False)
    op.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS uq_assets_user_account_isin
        ON assets (user_id, held_in_account_id, isin)
        WHERE isin IS NOT NULL AND held_in_account_id IS NOT NULL
        """
    )

    if "portfolio_import_commits" not in inspector.get_table_names():
        op.create_table(
            "portfolio_import_commits",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("user_id", sa.String(), nullable=False),
            sa.Column("idempotency_key", sa.String(), nullable=False),
            sa.Column("account_id", sa.UUID(), nullable=True),
            sa.Column("import_fingerprint", sa.String(), nullable=True),
            sa.Column("status", sa.String(), nullable=False, server_default="completed"),
            sa.Column("result_json", sa.Text(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("user_id", "idempotency_key", name="uq_portfolio_import_commits_user_idem"),
        )
        op.create_index("ix_portfolio_import_commits_user_id", "portfolio_import_commits", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_portfolio_import_commits_user_id", table_name="portfolio_import_commits")
    op.drop_table("portfolio_import_commits")
    op.execute("DROP INDEX IF EXISTS uq_assets_user_account_isin")
    op.drop_index("ix_assets_symbol", table_name="assets")
    op.drop_index("ix_assets_isin", table_name="assets")
    op.drop_column("assets", "symbol")
    op.drop_column("assets", "isin")
