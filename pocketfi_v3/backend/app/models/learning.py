import uuid
from sqlalchemy import Column, String, Integer, DateTime, Boolean, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from app.core.database import Base


class LearningLesson(Base):
    __tablename__ = "learning_lessons"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug = Column(String, primary_key=False, unique=True, index=True, nullable=False)
    title = Column(String, nullable=False)
    category = Column(String, nullable=False, default="Basics")  # Budgeting, Debt, Investing, Retirement, Taxes
    difficulty = Column(String, nullable=False, default="Beginner")  # Beginner, Intermediate, Advanced
    summary = Column(String, nullable=False)
    content_md = Column(Text, nullable=False)
    disclaimer = Column(Text, nullable=False, default="Educational guide for informational purposes only.")
    xp_reward = Column(Integer, nullable=False, default=25)
    order_index = Column(Integer, nullable=False, default=0)
    is_published = Column(Boolean, nullable=False, default=True)
    linked_tool_slug = Column(String, nullable=True)
    signup_intent = Column(String, nullable=True)
    conversion_cta = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class LearningQuizQuestion(Base):
    __tablename__ = "learning_quiz_questions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    lesson_slug = Column(String, nullable=False, index=True)
    question_text = Column(String, nullable=False)
    options_json = Column(Text, nullable=False)  # JSON array of strings
    correct_option_index = Column(Integer, nullable=False)
    explanation = Column(Text, nullable=False)
    source_reference = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class UserLearningProgress(Base):
    __tablename__ = "user_learning_progress"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    lesson_slug = Column(String, nullable=False, index=True)
    completed = Column(Boolean, nullable=False, default=False)
    quiz_score = Column(Integer, nullable=False, default=0)
    xp_earned = Column(Integer, nullable=False, default=0)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
