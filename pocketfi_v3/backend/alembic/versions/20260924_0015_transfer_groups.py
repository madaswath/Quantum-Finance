"""transfer groups for internal transfer matching"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260924_0015"
down_revision = "20260924_0014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "transfer_groups" not in tables:
        op.create_table(
            "transfer_groups",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("user_id", sa.String(), nullable=False),
            sa.Column("amount", sa.Numeric(15, 2), nullable=False),
            sa.Column("match_quality", sa.String(), nullable=False, server_default="EXACT_TRANSFER_MATCH"),
            sa.Column("reference", sa.String(), nullable=True),
            sa.Column("status", sa.String(), nullable=False, server_default="matched"),
            sa.Column("idempotency_key", sa.String(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("idempotency_key", name="uq_transfer_groups_idempotency_key"),
        )
        op.create_index("ix_transfer_groups_user_id", "transfer_groups", ["user_id"], unique=False)

    if "transfer_group_members" not in tables:
        op.create_table(
            "transfer_group_members",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("transfer_group_id", sa.UUID(), nullable=False),
            sa.Column("transaction_id", sa.UUID(), nullable=True),
            sa.Column("account_id", sa.UUID(), nullable=False),
            sa.Column("leg_role", sa.String(), nullable=False),
            sa.Column("posting_date", sa.Date(), nullable=True),
            sa.Column("preview_row_key", sa.String(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.ForeignKeyConstraint(["transfer_group_id"], ["transfer_groups.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["transaction_id"], ["transactions.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["account_id"], ["accounts.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("transfer_group_id", "leg_role", name="uq_transfer_group_leg_role"),
            sa.UniqueConstraint("transaction_id", name="uq_transfer_group_member_transaction"),
        )
        op.create_index(
            "ix_transfer_group_members_transfer_group_id",
            "transfer_group_members",
            ["transfer_group_id"],
            unique=False,
        )

    if "transactions" in tables:
        cols = {c["name"] for c in inspector.get_columns("transactions")}
        if "transfer_group_id" not in cols:
            op.add_column("transactions", sa.Column("transfer_group_id", sa.UUID(), nullable=True))
            op.create_index("ix_transactions_transfer_group_id", "transactions", ["transfer_group_id"], unique=False)
            op.create_foreign_key(
                "fk_transactions_transfer_group_id",
                "transactions",
                "transfer_groups",
                ["transfer_group_id"],
                ["id"],
                ondelete="SET NULL",
            )


def downgrade() -> None:
    op.drop_constraint("fk_transactions_transfer_group_id", "transactions", type_="foreignkey")
    op.drop_index("ix_transactions_transfer_group_id", table_name="transactions")
    op.drop_column("transactions", "transfer_group_id")
    op.drop_table("transfer_group_members")
    op.drop_table("transfer_groups")
