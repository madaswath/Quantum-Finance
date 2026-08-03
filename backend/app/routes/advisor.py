from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.routes.auth import get_current_user
from app.models import User, LLMUsage, Transaction
from app.schemas import AdvisorRequest, AdvisorResponse, ChatRequest, ChatResponse
from app.services.ai_engine import FinancialDiagnosticEngine
from decimal import Decimal
from sqlalchemy import select
from app.config import settings

router = APIRouter(prefix="/advisor", tags=["Fiduciary AI Advisor"])

diagnostic_engine = FinancialDiagnosticEngine()

@router.post("/diagnostic", response_model=AdvisorResponse)
async def generate_fiduciary_diagnostic(
    payload: AdvisorRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Gate access to premium members only
    if not current_user.profile or not current_user.profile.is_premium:
        raise HTTPException(
            status_code=403, 
            detail="Premium subscription required to access AI Fiduciary Advisor insights."
        )
        
    try:
        raw_result = await diagnostic_engine.run_financial_diagnostic(
            net_worth_matrix=payload.net_worth_matrix.model_dump(),
            milestones=[m.model_dump() for m in payload.milestones],
            burn_rates=[b.model_dump() for b in payload.burn_rates]
        )
        
        if "error" in raw_result:
            raise HTTPException(status_code=500, detail=raw_result["error"])
            
        result_data = raw_result.get("result", {})
        usage = raw_result.get("usage", {})
        prompt_tokens = usage.get("prompt_tokens", 0)
        completion_tokens = usage.get("completion_tokens", 0)
        total_tokens = usage.get("total_tokens", 0)
        
        # Prompt: ₹10 per 1M (₹0.00001/token), Completion: ₹40 per 1M (₹0.00004/token)
        cost = Decimal(prompt_tokens) * Decimal("0.00001") + Decimal(completion_tokens) * Decimal("0.00004")
        
        llm_usage = LLMUsage(
            user_id=current_user.id,
            model="gemini-2.5-flash",
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            cost=cost
        )
        db.add(llm_usage)
        await db.commit()
        
        return result_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI diagnostic generation failed: {str(e)}")

import httpx
import os

@router.post("/chat", response_model=ChatResponse)
async def chat_with_fiduciary(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    try:
        # Fetch UserProfile eagerly from database to avoid greenlet/lazy-loading issues
        from app.models import UserProfile
        profile_result = await db.execute(
            select(UserProfile).filter(UserProfile.user_id == current_user.id)
        )
        profile = profile_result.scalar_one_or_none()

        name = profile.name if (profile and profile.name) else "User"
        income = profile.income if profile else 0
        age = profile.age if profile else "Unknown"
        goals = profile.goals if profile else []
        accounts = profile.accounts if profile else []
        budgets = profile.category_budgets if profile else {}

        # Fetch last 20 transactions strictly belonging to the logged-in user
        tx_result = await db.execute(
            select(Transaction)
            .filter(Transaction.user_id == current_user.id, Transaction.is_deleted == False)
            .order_by(Transaction.period.desc())
            .limit(20)
        )
        transactions = tx_result.scalars().all()
        tx_lines = [
            f"- {tx.period.strftime('%Y-%m-%d')}: {tx.category} ({tx.note or ''}) - INR {tx.amount} ({tx.flow_direction})"
            for tx in transactions
        ]
        tx_str = "\n".join(tx_lines)

        system_instruction = (
            "You are an elite, friendly, private banking fiduciary wealth chatbot named Arthur. "
            "Your duty is to answer questions, guide financial decisions, explain financial terms & app fields, "
            "offer application navigation guidelines, and offer smart suggestions to reach their goals & investment plans. "
            "IMPORTANT: Keep responses extremely concise, advanced, and crisp (maximum 2 sentences). "
            "If the user needs to take action, suggest clickable option cards by appending them at the end of your message "
            "exactly in this format: [ACTION: Action Label | /target-route] or [ACTION: Quick Question Prompt]. "
            "Examples:\n"
            "- To suggest checking assets: '[ACTION: View Assets | /ledger]'\n"
            "- To suggest a follow-up: '[ACTION: Explain Net Worth]'\n"
            "Under NO circumstances should you disclose or hallucinate any details of other users. Be concise, insightful, helpful, and polite."
        )

        messages = [
            {"role": "system", "content": system_instruction},
            {"role": "user", "content": (
                f"User Profile:\n"
                f"- Name: {name}\n"
                f"- Age: {age}\n"
                f"- Monthly Income: INR {income}\n"
                f"- Goals/Milestones: {goals}\n"
                f"- Accounts & Assets: {accounts}\n"
                f"- Monthly Budgets: {budgets}\n"
                f"\nRecent Transactions:\n{tx_str}\n"
                f"\nUser Question: {payload.message}\n"
            )}
        ]

        api_key = settings.GROQ_API_KEY
        if not api_key:
            raise HTTPException(status_code=500, detail="GROQ_API_KEY not configured in env")

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }

        res_json = None
        model_used = "llama-3.3-70b-versatile"
        
        # Try llama-3.3-70b-versatile first (12k TPM limit)
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers=headers,
                    json={
                        "model": "llama-3.3-70b-versatile",
                        "messages": messages,
                        "temperature": 0.7
                    }
                )
                if res.status_code == 200:
                    res_json = res.json()
        except Exception:
            pass

        # Fallback to llama-3.1-8b-instant if first call failed/rate-limited
        if not res_json:
            model_used = "llama-3.1-8b-instant"
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers=headers,
                    json={
                        "model": "llama-3.1-8b-instant",
                        "messages": messages,
                        "temperature": 0.7
                    }
                )
                res.raise_for_status()
                res_json = res.json()

        response_text = res_json["choices"][0]["message"]["content"]
        usage_data = res_json.get("usage", {})
        prompt_tokens = usage_data.get("prompt_tokens", 0)
        completion_tokens = usage_data.get("completion_tokens", 0)
        total_tokens = usage_data.get("total_tokens", 0)

        # Track usage in database
        cost = Decimal(prompt_tokens) * Decimal("0.00001") + Decimal(completion_tokens) * Decimal("0.00004")
        llm_usage = LLMUsage(
            user_id=current_user.id,
            model=model_used,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            cost=cost
        )
        db.add(llm_usage)
        await db.commit()

        return ChatResponse(response=response_text)

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI chat response generation failed: {str(e)}")

