"""Auth security: token_version, OTP hardening, login lockout.

Revision ID: 20260914_0008
Revises: 20260909_0007
Create Date: 2026-09-14
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260914_0008"
down_revision: Union[str, None] = "20260909_0007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "profiles" in existing:
        cols = {c["name"] for c in inspector.get_columns("profiles")}
        if "token_version" not in cols:
            op.add_column(
                "profiles",
                sa.Column("token_version", sa.Integer(), nullable=False, server_default="1"),
            )

    if "otp_verifications" in existing:
        cols = {c["name"] for c in inspector.get_columns("otp_verifications")}
        if "otp_used_at" not in cols:
            op.add_column("otp_verifications", sa.Column("otp_used_at", sa.DateTime(timezone=True), nullable=True))
        if "verify_fail_count" not in cols:
            op.add_column(
                "otp_verifications",
                sa.Column("verify_fail_count", sa.Integer(), nullable=False, server_default="0"),
            )
        if "last_sent_at" not in cols:
            op.add_column("otp_verifications", sa.Column("last_sent_at", sa.DateTime(timezone=True), nullable=True))
        if "otp_purpose" not in cols:
            op.add_column(
                "otp_verifications",
                sa.Column("otp_purpose", sa.String(), nullable=False, server_default="signup"),
            )

    if "auth_login_lockouts" not in existing:
        op.create_table(
            "auth_login_lockouts",
            sa.Column("email", sa.String(), primary_key=True),
            sa.Column("failed_attempts", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("locked_until", sa.DateTime(timezone=True), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "auth_login_lockouts" in existing:
        op.drop_table("auth_login_lockouts")

    if "otp_verifications" in existing:
        cols = {c["name"] for c in inspector.get_columns("otp_verifications")}
        for name in ("otp_purpose", "last_sent_at", "verify_fail_count", "otp_used_at"):
            if name in cols:
                op.drop_column("otp_verifications", name)

    if "profiles" in existing:
        cols = {c["name"] for c in inspector.get_columns("profiles")}
        if "token_version" in cols:
            op.drop_column("profiles", "token_version")
