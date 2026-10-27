import json
import uuid
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session

from app.models.learning import LearningLesson, LearningQuizQuestion, UserLearningProgress
from app.services.engagement_service import award_xp

DEFAULT_CURRICULUM = [
    {
        "slug": "emergency-fund-101",
        "title": "Emergency Fund Essentials",
        "category": "Basics",
        "difficulty": "Beginner",
        "order_index": 1,
        "xp_reward": 25,
        "summary": "Why every financial plan starts with 3–6 months of living expenses in liquid accounts.",
        "content_md": """### Why an Emergency Fund Comes First

An **Emergency Fund** is the foundation of financial resilience. Before investing aggressively in equities or high-yield assets, ensure you have a financial shock absorber.

#### Key Principles:
1. **Target Size:** 3 to 6 months of mandatory living expenses (Rent, EMIs, Groceries, Utilities, Insurance premiums).
2. **Where to Keep It:** High-liquidity, low-risk accounts:
   - High-yield savings bank accounts.
   - Liquid mutual funds or sweep-in fixed deposits (FDs).
3. **When to Use:** Medical emergencies, unexpected job transitions, urgent home or vehicle repairs. Never use it for discretionary shopping or vacation bookings!
""",
        "disclaimer": "Educational guide only. Determine your exact emergency reserve based on personal dependents and income stability.",
        "questions": [
            {
                "question_text": "What is the recommended size for an individual's emergency fund?",
                "options": [
                    "1 month of discretionary shopping expenses",
                    "3 to 6 months of essential living expenses",
                    "10 years of salary",
                    "I am not sure"
                ],
                "correct_option_index": 1,
                "explanation": "Financial planners universally recommend 3–6 months of essential living expenses kept in liquid, easily accessible accounts.",
                "source_reference": "RBI & Financial Planning Standards Board (FPSB)",
            },
            {
                "question_text": "Which of the following is the most suitable vehicle for holding an emergency reserve?",
                "options": [
                    "Direct stock equities",
                    "Real estate physical property",
                    "High-yield savings account or liquid mutual fund",
                    "Cryptocurrency tokens"
                ],
                "correct_option_index": 2,
                "explanation": "Emergency funds require immediate capital preservation and liquidity without the risk of market drawdowns when you need the cash.",
                "source_reference": "SEBI Investor Education",
            }
        ],
    },
    {
        "slug": "budget-50-30-20",
        "title": "50/30/20 Rule Practical Guide",
        "category": "Budgeting",
        "difficulty": "Beginner",
        "order_index": 2,
        "xp_reward": 25,
        "summary": "Structure your monthly take-home salary into Needs, Wants, and Wealth Investments.",
        "content_md": """### Mastering the 50/30/20 Framework

The 50/30/20 rule provides an intuitive, sustainable budget split for your net monthly income:

- **50% Needs:** Housing, utilities, groceries, transportation, minimum debt payments, healthcare.
- **30% Wants:** Dining out, entertainment, subscriptions, hobbies, travel.
- **20% Savings & Debt Acceleration:** Automated SIPs, emergency fund contributions, extra principal repayments, retirement funds.

If your living costs in tier-1 metro cities exceed 50%, adapt gracefully to 60/20/20 without abandoning the investment habit!
""",
        "disclaimer": "General guideline. Tailor percentages to your local cost of living and specific debt commitments.",
        "questions": [
            {
                "question_text": "Under the 50/30/20 budgeting rule, what category does your monthly electricity bill belong to?",
                "options": [
                    "Wants (30%)",
                    "Needs (50%)",
                    "Savings (20%)",
                    "Discretionary Surplus"
                ],
                "correct_option_index": 1,
                "explanation": "Electricity and basic utilities are essential living requirements, falling under the 50% Needs category.",
                "source_reference": "PocketFi Financial Curriculum",
            }
        ],
    },
    {
        "slug": "inflation-compounding",
        "title": "Inflation & Compounding Power",
        "category": "Investing",
        "difficulty": "Intermediate",
        "order_index": 3,
        "xp_reward": 30,
        "summary": "How inflation erodes idle cash and how long-term compounding beats the cost of living.",
        "content_md": """### Beat Inflation Through Compounding

- **Inflation** is the rate at which general prices rise, reducing your purchasing power over time (historically ~6% in India).
- Keeping excess wealth in low-interest cash means your real purchasing power shrinks every year.
- **Compounding** allows your returns to generate their own returns over multi-year investment horizons:
  $$A = P(1 + r/n)^{nt}$$
""",
        "disclaimer": "Educational illustration. Past returns do not guarantee future investment performance.",
        "questions": [
            {
                "question_text": "If inflation is 6% per year, what happens to ₹1,00,000 kept in a 3% savings account?",
                "options": [
                    "You gain 3% in real purchasing power",
                    "Your real purchasing power decreases by ~3% per year",
                    "Nothing changes",
                    "I am not sure"
                ],
                "correct_option_index": 1,
                "explanation": "Real Return = Nominal Return (3%) - Inflation (6%) = -3%. The purchasing power decreases over time.",
                "source_reference": "National Institute of Securities Markets (NISM)",
            }
        ],
    },
    {
        "slug": "fire-retire-india",
        "title": "How much do you need to retire in India?",
        "category": "FIRE",
        "difficulty": "Intermediate",
        "order_index": 4,
        "xp_reward": 30,
        "summary": "Translate lifestyle expenses into a FIRE corpus using inflation and safe withdrawal assumptions.",
        "linked_tool_slug": "fire-calculator",
        "signup_intent": "fire",
        "conversion_cta": "Calculate your FIRE number",
        "content_md": """### Retire on your terms

FIRE planning starts with **annual lifestyle expenses**, not a random crore target.

1. Estimate today's annual spending (excluding one-offs).
2. Inflate to your planned retirement age (typically 6% in India).
3. Multiply by 25× (4% safe withdrawal rule) for a standard FIRE corpus.

Use PocketFi's public FIRE calculator for the exact math, then create the goal inside the app to track SIP progress automatically.
""",
        "disclaimer": "Educational illustration only. Adjust assumptions with a qualified advisor.",
        "questions": [],
    },
]


def seed_curriculum_if_needed(db: Session) -> None:
    """Ensure foundational learning lessons and quizzes exist in database."""
    for item in DEFAULT_CURRICULUM:
        lesson = db.query(LearningLesson).filter(LearningLesson.slug == item["slug"]).first()
        if not lesson:
            lesson = LearningLesson(
                slug=item["slug"],
                title=item["title"],
                category=item["category"],
                difficulty=item["difficulty"],
                order_index=item["order_index"],
                xp_reward=item["xp_reward"],
                summary=item["summary"],
                content_md=item["content_md"],
                disclaimer=item["disclaimer"],
                linked_tool_slug=item.get("linked_tool_slug"),
                signup_intent=item.get("signup_intent"),
                conversion_cta=item.get("conversion_cta"),
                is_published=True,
            )
            db.add(lesson)
            db.commit()
            db.refresh(lesson)

            for q_data in item.get("questions", []):
                q = LearningQuizQuestion(
                    lesson_slug=item["slug"],
                    question_text=q_data["question_text"],
                    options_json=json.dumps(q_data["options"]),
                    correct_option_index=q_data["correct_option_index"],
                    explanation=q_data["explanation"],
                    source_reference=q_data.get("source_reference"),
                )
                db.add(q)
            db.commit()


def list_lessons(db: Session, user_id: Optional[str] = None) -> List[Dict[str, Any]]:
    """List all published financial lessons with optional user completion status."""
    seed_curriculum_if_needed(db)
    lessons = (
        db.query(LearningLesson)
        .filter(LearningLesson.is_published == True)
        .order_by(LearningLesson.order_index.asc())
        .all()
    )

    user_progress_map = {}
    if user_id:
        progress_rows = (
            db.query(UserLearningProgress)
            .filter(UserLearningProgress.user_id == user_id)
            .all()
        )
        user_progress_map = {p.lesson_slug: p for p in progress_rows}

    results = []
    for l in lessons:
        p = user_progress_map.get(l.slug)
        results.append({
            "slug": l.slug,
            "title": l.title,
            "category": l.category,
            "difficulty": l.difficulty,
            "summary": l.summary,
            "xp_reward": l.xp_reward,
            "order_index": l.order_index,
            "completed": bool(p and p.completed),
            "quiz_score": p.quiz_score if p else 0,
        })
    return results


def get_lesson_by_slug(db: Session, slug: str, user_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Retrieve full lesson markdown, disclaimer, and associated quiz questions."""
    seed_curriculum_if_needed(db)
    lesson = db.query(LearningLesson).filter(LearningLesson.slug == slug, LearningLesson.is_published == True).first()
    if not lesson:
        return None

    questions = (
        db.query(LearningQuizQuestion)
        .filter(LearningQuizQuestion.lesson_slug == slug)
        .order_by(LearningQuizQuestion.created_at.asc())
        .all()
    )

    q_list = []
    for q in questions:
        opts = []
        try:
            opts = json.loads(q.options_json)
        except Exception:
            opts = []

        q_list.append({
            "id": str(q.id),
            "question_text": q.question_text,
            "options": opts,
            "correct_option_index": q.correct_option_index,
            "explanation": q.explanation,
            "source_reference": q.source_reference,
        })

    user_prog = None
    if user_id:
        user_prog = (
            db.query(UserLearningProgress)
            .filter(UserLearningProgress.user_id == user_id, UserLearningProgress.lesson_slug == slug)
            .first()
        )

    return {
        "slug": lesson.slug,
        "title": lesson.title,
        "category": lesson.category,
        "difficulty": lesson.difficulty,
        "summary": lesson.summary,
        "content_md": lesson.content_md,
        "disclaimer": lesson.disclaimer,
        "xp_reward": lesson.xp_reward,
        "completed": bool(user_prog and user_prog.completed),
        "quiz_score": user_prog.quiz_score if user_prog else 0,
        "questions": q_list,
    }


def submit_lesson_quiz(
    db: Session,
    user_id: str,
    slug: str,
    selected_options: List[int],
) -> Dict[str, Any]:
    """
    Grade lesson quiz responses, record completion, and reward XP safely.
    Rewards learning participation without penalizing mistakes.
    """
    lesson_data = get_lesson_by_slug(db, slug, user_id)
    if not lesson_data:
        return {"status": "error", "message": "Lesson not found"}

    questions = lesson_data["questions"]
    total_questions = len(questions)
    correct_count = 0
    feedback = []

    for idx, q in enumerate(questions):
        user_choice = selected_options[idx] if idx < len(selected_options) else None
        is_correct = (user_choice == q["correct_option_index"])
        if is_correct:
            correct_count += 1

        feedback.append({
            "question_id": q["id"],
            "question_text": q["question_text"],
            "selected_option": user_choice,
            "correct_option_index": q["correct_option_index"],
            "is_correct": is_correct,
            "explanation": q["explanation"],
        })

    score_pct = int(round((correct_count / total_questions * 100))) if total_questions > 0 else 100

    prog = (
        db.query(UserLearningProgress)
        .filter(UserLearningProgress.user_id == user_id, UserLearningProgress.lesson_slug == slug)
        .first()
    )
    is_first_completion = False

    if not prog:
        prog = UserLearningProgress(
            user_id=user_id,
            lesson_slug=slug,
            completed=True,
            quiz_score=score_pct,
            xp_earned=lesson_data["xp_reward"],
            completed_at=datetime.now(timezone.utc),
        )
        db.add(prog)
        is_first_completion = True
    else:
        if not prog.completed:
            prog.completed = True
            is_first_completion = True
        prog.quiz_score = max(prog.quiz_score, score_pct)
        prog.completed_at = datetime.now(timezone.utc)

    # Award XP idempotently on first completion
    xp_awarded = 0
    if is_first_completion:
        xp_res = award_xp(
            db=db,
            user_id=user_id,
            activity_type="lesson_complete",
            xp_amount=int(lesson_data["xp_reward"]),
            idempotency_key=f"lesson_{user_id}_{slug}",
            metadata={"slug": slug, "score": score_pct},
        )
        xp_awarded = xp_res["awarded"]

    db.commit()

    return {
        "status": "completed",
        "lesson_slug": slug,
        "score_pct": score_pct,
        "correct_answers": correct_count,
        "total_questions": total_questions,
        "xp_awarded": xp_awarded,
        "feedback": feedback,
    }
