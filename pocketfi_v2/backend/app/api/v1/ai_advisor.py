from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import Profile
from app.schemas.finance import ArthurAIChatRequest, ArthurAIChatResponse
from app.services.arthur_context_service import ARTHUR_DISCLAIMER, build_user_context
from app.services.llm_service import get_arthur_ai_response

router = APIRouter(prefix="/ai", tags=["Arthur AI Fiduciary Advisor"])


@router.post("/arthur-chat", response_model=ArthurAIChatResponse)
async def arthur_chat(
    payload: ArthurAIChatRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Arthur AI chat powered by Groq.
    Context is loaded ONLY for the authenticated user (JWT / session token).
    """
    user_id = current_user["user_id"]
    user_text = (payload.prompt or payload.user_message or "").strip()
    if not user_text:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    # Ensure profile exists for this authenticated user only
    prof = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="User profile not found.")

    user_context = build_user_context(db, user_id)
    result = await get_arthur_ai_response(user_text, user_context)

    reply_text = result.get("response") or result.get("reply") or ""
    if not reply_text.strip():
        reply_text = (
            f"I could not generate a full answer right now, {user_context['name']}. "
            f"Please try again in a moment.{ARTHUR_DISCLAIMER}"
        )

    return {
        "reply": reply_text,
        "response": reply_text,
        "timestamp": datetime.now(),
    }
