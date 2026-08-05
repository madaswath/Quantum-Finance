from decimal import Decimal

import httpx

from app.config import settings
from app.exceptions.advisor import AIConfigurationError, AIServiceError, PremiumRequiredError
from app.models import LLMUsage, User
from app.repositories.transaction_repository import TransactionRepository
from app.repositories.user_repository import UserRepository
from app.schemas.advisor import AdvisorRequest, ChatRequest, ChatResponse
from app.services.ai_engine import FinancialDiagnosticEngine

diagnostic_engine = FinancialDiagnosticEngine()


class AdvisorService:
    def __init__(self, user_repo: UserRepository, transaction_repo: TransactionRepository):
        self.user_repo = user_repo
        self.transaction_repo = transaction_repo

    async def generate_fiduciary_diagnostic(self, user: User, payload: AdvisorRequest) -> dict:
        if not user.profile or not user.profile.is_premium:
            raise PremiumRequiredError()

        raw_result = await diagnostic_engine.run_financial_diagnostic(
            net_worth_matrix=payload.net_worth_matrix.model_dump(),
            milestones=[m.model_dump() for m in payload.milestones],
            burn_rates=[b.model_dump() for b in payload.burn_rates],
        )

        if "error" in raw_result:
            raise AIServiceError(raw_result["error"])

        result_data = raw_result.get("result", {})
        usage = raw_result.get("usage", {})
        prompt_tokens = usage.get("prompt_tokens", 0)
        completion_tokens = usage.get("completion_tokens", 0)
        total_tokens = usage.get("total_tokens", 0)

        cost = Decimal(prompt_tokens) * Decimal("0.00001") + Decimal(completion_tokens) * Decimal("0.00004")
        llm_usage = LLMUsage(
            user_id=user.id,
            model="gemini-2.5-flash",
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            cost=cost,
        )
        await self.user_repo.create_llm_usage(llm_usage)
        return result_data

    async def chat_with_fiduciary(self, user: User, payload: ChatRequest) -> ChatResponse:
        profile = await self.user_repo.get_profile_by_user_id(user.id)

        name = profile.name if (profile and profile.name) else "User"
        income = profile.income if profile else 0
        age = profile.age if profile else "Unknown"
        goals = profile.goals if profile else []
        accounts = profile.accounts if profile else []
        budgets = profile.category_budgets if profile else {}

        transactions = await self.transaction_repo.list_recent_by_user(user.id, limit=20)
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
            {
                "role": "user",
                "content": (
                    f"User Profile:\n"
                    f"- Name: {name}\n"
                    f"- Age: {age}\n"
                    f"- Monthly Income: INR {income}\n"
                    f"- Goals/Milestones: {goals}\n"
                    f"- Accounts & Assets: {accounts}\n"
                    f"- Monthly Budgets: {budgets}\n"
                    f"\nRecent Transactions:\n{tx_str}\n"
                    f"\nUser Question: {payload.message}\n"
                ),
            },
        ]

        if not settings.GROQ_API_KEY:
            raise AIConfigurationError()

        headers = {
            "Authorization": f"Bearer {settings.GROQ_API_KEY}",
            "Content-Type": "application/json",
        }

        res_json = None
        model_used = "llama-3.3-70b-versatile"

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers=headers,
                    json={
                        "model": "llama-3.3-70b-versatile",
                        "messages": messages,
                        "temperature": 0.7,
                    },
                )
                if res.status_code == 200:
                    res_json = res.json()
        except Exception:
            pass

        if not res_json:
            model_used = "llama-3.1-8b-instant"
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers=headers,
                    json={
                        "model": "llama-3.1-8b-instant",
                        "messages": messages,
                        "temperature": 0.7,
                    },
                )
                res.raise_for_status()
                res_json = res.json()

        response_text = res_json["choices"][0]["message"]["content"]
        usage_data = res_json.get("usage", {})
        prompt_tokens = usage_data.get("prompt_tokens", 0)
        completion_tokens = usage_data.get("completion_tokens", 0)
        total_tokens = usage_data.get("total_tokens", 0)

        cost = Decimal(prompt_tokens) * Decimal("0.00001") + Decimal(completion_tokens) * Decimal("0.00004")
        llm_usage = LLMUsage(
            user_id=user.id,
            model=model_used,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            cost=cost,
        )
        await self.user_repo.create_llm_usage(llm_usage)
        return ChatResponse(response=response_text)
