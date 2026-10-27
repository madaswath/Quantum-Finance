from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.core.entitlements import consume_usage_quota, get_entitlements_summary
from app.models.user import Profile
from app.services.privacy_service import read_preferences
from app.services.admin_billing_service import log_ai_usage
from app.models.events import ArthurAIAuditLog
from app.services.arthur_context_service import ARTHUR_DISCLAIMER
from app.services.financial_context_service import build_canonical_financial_context
from app.services.llm_service import get_arthur_ai_response

router = APIRouter(prefix="/ai", tags=["Arthur AI Fiduciary Advisor"])


class FounderUpgradeRequest(BaseModel):
    founder_code: str | None = None


@router.post("/arthur-chat")
async def arthur_chat(
    payload: dict,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    user_text = (payload.get("prompt") or payload.get("user_message") or "").strip()
    if not user_text:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    prof = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="User profile not found.")

    usage = consume_usage_quota(db, user_id, "arthur_messages_per_month")
    purpose = (payload.get("purpose") or "arthur_chat").strip()
    include_transactions = payload.get("include_transactions", True)
    user_context = build_canonical_financial_context(
        db,
        user_id,
        purpose=purpose,
        include_transactions=bool(include_transactions),
    )
    prefs = read_preferences(prof.privacy_preferences)
    if not prefs.get("personalized_insights"):
        user_context.pop("financial_intelligence", None)
    if not prefs.get("arthur_ledger_context"):
        user_context["recent_transactions"] = []
        user_context["budgets"] = []
        user_context["accounts"] = []
        user_context["goals"] = []
        user_context["top_expense_categories"] = []
        user_context.pop("financial_intelligence", None)
    try:
        result = await get_arthur_ai_response(user_text, user_context)
    except HTTPException as exc:
        db.add(
            ArthurAIAuditLog(
                user_id=user_id,
                provider="unknown",
                model=None,
                purpose=purpose,
                context_categories=",".join(user_context.get("metadata", {}).get("context_categories") or []),
                result_status="failure",
                response_type="error",
            )
        )
        db.commit()
        raise exc

    token_usage = result.get("usage") or {}
    proposals = result.get("proposals") or []
    if token_usage.get("total_tokens"):
        log_ai_usage(
            db,
            user_id=user_id,
            scope="arthur_user",
            model=result.get("model"),
            prompt_tokens=int(token_usage.get("prompt_tokens") or 0),
            completion_tokens=int(token_usage.get("completion_tokens") or 0),
        )
    db.add(
        ArthurAIAuditLog(
            user_id=user_id,
            provider=result.get("provider") or "unknown",
            model=result.get("model"),
            purpose=purpose,
            context_categories=",".join(user_context.get("metadata", {}).get("context_categories") or []),
            prompt_tokens=int(token_usage.get("prompt_tokens") or 0),
            completion_tokens=int(token_usage.get("completion_tokens") or 0),
            latency_ms=int(result.get("latency_ms") or 0),
            result_status="success",
            fallback_used=bool(result.get("fallback_used")),
            proposal_generated=bool(proposals),
            response_type="proposal" if proposals else "answer",
        )
    )
    if not token_usage.get("total_tokens"):
        db.commit()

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
        "usage": usage,
        "proposals": result.get("proposals") or [],
        "prompt_version": user_context.get("metadata", {}).get("prompt_version"),
        "data_categories_used": user_context.get("metadata", {}).get("data_categories_used", []),
    }


class ArthurProposalRequest(BaseModel):
    proposal_type: str = "transaction_recategorize"
    transaction_id: str
    changes: dict = {}
    reason: str = ""


@router.post("/proposals")
def create_arthur_proposal(
    payload: ArthurProposalRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Stage a ledger proposal from Arthur — no mutation until user confirms via ledger apply."""
    from app.services.proposal_service import create_ledger_proposal, serialize_proposal

    op = create_ledger_proposal(
        db,
        user_id=current_user["user_id"],
        proposal_type=payload.proposal_type,
        transaction_id=payload.transaction_id,
        changes=payload.changes,
        reason=payload.reason,
        source="arthur",
    )
    db.commit()
    db.refresh(op)
    return serialize_proposal(op)
