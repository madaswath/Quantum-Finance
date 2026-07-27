from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.routes.auth import get_current_user
from app.models import User, LLMUsage
from app.schemas import AdvisorRequest, AdvisorResponse
from app.services.ai_engine import FinancialDiagnosticEngine
from decimal import Decimal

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
            model="gemini-3.5-flash",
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

from app.schemas import ChatRequest, ChatResponse
from app.models import Transaction
from sqlalchemy.future import select
from google.genai import types

@router.post("/chat", response_model=ChatResponse)
async def chat_with_fiduciary(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    try:
        profile = current_user.profile
        name = profile.name if (profile and profile.name) else "User"
        income = profile.income if profile else 0
        age = profile.age if profile else "Unknown"
        goals = profile.goals if profile else []
        accounts = profile.accounts if profile else []
        budgets = profile.category_budgets if profile else {}

        # Fetch last 20 transactions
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
            "You are an elite, friendly, private banking fiduciary wealth chatbot named BudgetBee AI. "
            "Your duty is to answer questions, guide financial decisions, and offer smart financial advice "
            "to the user based on their financial profile, budget limits, asset accounts, and recent transactions. "
            "Be concise, insightful, helpful, and polite. Make sure your advice aligns with fiduciary duties."
        )

        prompt = (
            f"User Profile:\n"
            f"- Name: {name}\n"
            f"- Age: {age}\n"
            f"- Monthly Income: INR {income}\n"
            f"- Goals/Milestones: {goals}\n"
            f"- Accounts & Assets: {accounts}\n"
            f"- Monthly Budgets: {budgets}\n"
            f"\nRecent Transactions:\n{tx_str}\n"
            f"\nUser Question: {payload.message}\n"
            f"\nProvide your response directly."
        )

        response = diagnostic_engine.client.models.generate_content(
            model='gemini-3.5-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.7,
            )
        )

        # Track usage in database
        usage_data = response.usage_metadata
        if usage_data:
            prompt_tokens = getattr(usage_data, "prompt_token_count", 0)
            completion_tokens = getattr(usage_data, "candidates_token_count", 0)
            total_tokens = getattr(usage_data, "total_token_count", 0)
            # Cost calc
            cost = Decimal(prompt_tokens) * Decimal("0.00001") + Decimal(completion_tokens) * Decimal("0.00004")
            llm_usage = LLMUsage(
                user_id=current_user.id,
                model="gemini-3.5-flash",
                prompt_tokens=prompt_tokens,
                completion_tokens=completion_tokens,
                total_tokens=total_tokens,
                cost=cost
            )
            db.add(llm_usage)
            await db.commit()

        return ChatResponse(response=response.text)

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI chat response generation failed: {str(e)}")

