import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import ARRAY, FLOAT, UUID
from sqlalchemy.orm import relationship

from app.database import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    period = Column(DateTime(timezone=True), nullable=False)
    account_source = Column(String(100), nullable=False)
    category = Column(String(100), nullable=False)
    subcategory = Column(String(100), nullable=True)
    note = Column(Text, nullable=True)
    amount = Column(Numeric(12, 2), nullable=False)
    flow_direction = Column(String(10), nullable=False)
    embedding = Column(ARRAY(FLOAT), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    is_deleted = Column(Boolean, default=False, nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    transaction_type = Column(String(50), nullable=True)

    user = relationship("User", back_populates="transactions")
