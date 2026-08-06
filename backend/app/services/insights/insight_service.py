from dataclasses import dataclass, field
from datetime import datetime, timezone
from uuid import UUID

from app.exceptions.insight import InsightNotFoundError
from app.models import User
from app.repositories.insight_repository import InsightRepository
from app.schemas.dashboard import ArthurInsightSchema
from app.schemas.insight import InsightActionResponse, InsightActionSchema, InsightListResponse, InsightSchema, InsightStatus
from app.services.insights.analyzers import run_analyzers
from app.services.insights.facts import build_facts


@dataclass
class _UserInsightState:
    dismissed: set[str] = field(default_factory=set)
    completed: set[str] = field(default_factory=set)
    history: list[InsightSchema] = field(default_factory=list)


# Ephemeral per-process state until v1.2 persistence layer.
_INSIGHT_STATES: dict[UUID, _UserInsightState] = {}


def _severity_to_legacy(severity: str) -> str:
    mapping = {
        "high": "warning",
        "medium": "warning",
        "low": "info",
        "info": "info",
        "warning": "warning",
        "success": "success",
    }
    return mapping.get(severity, "info")


def _enrich_capabilities(insight: InsightSchema) -> InsightSchema:
    caps: list[str] = ["dashboard", "arthur", "monthly-review"]
    if insight.severity in ("high", "medium", "warning"):
        caps.append("notification")
    if insight.severity in ("high", "warning"):
        caps.append("mobile")
    return insight.model_copy(update={"capabilities": caps})


def to_arthur_insight(insight: InsightSchema) -> ArthurInsightSchema:
    action = insight.actions[0] if insight.actions else None
    return ArthurInsightSchema(
        id=insight.id,
        title=insight.title,
        message=insight.description,
        severity=_severity_to_legacy(insight.severity),
        action_label=action.label if action else None,
        action_route=action.route if action else None,
    )


class InsightService:
    def __init__(self, insight_repo: InsightRepository):
        self.insight_repo = insight_repo

    def _state(self, user_id: UUID) -> _UserInsightState:
        if user_id not in _INSIGHT_STATES:
            _INSIGHT_STATES[user_id] = _UserInsightState()
        return _INSIGHT_STATES[user_id]

    async def _generate_insights(self, user: User) -> list[InsightSchema]:
        ctx = await self.insight_repo.load_context(user.id)
        facts = build_facts(ctx)
        raw = run_analyzers(facts)

        if not raw:
            raw = [
                InsightSchema(
                    id="welcome",
                    type="Welcome",
                    category="Arthur",
                    severity="info",
                    title="Arthur is watching",
                    description="Add transactions and goals to unlock personalized insights.",
                    summary="Get started with PocketFi",
                    score=10,
                    confidence=1.0,
                    actions=[InsightActionSchema(label="Ask Arthur", route="/arthur")],
                    tags=["onboarding"],
                    source="system",
                    created_at=datetime.now(timezone.utc),
                )
            ]

        return self._merge_and_rank(raw)

    def _merge_and_rank(self, insights: list[InsightSchema]) -> list[InsightSchema]:
        by_id: dict[str, InsightSchema] = {}
        for insight in insights:
            existing = by_id.get(insight.id)
            if existing is None or insight.score > existing.score:
                by_id[insight.id] = insight
        return sorted(
            [_enrich_capabilities(i) for i in by_id.values()],
            key=lambda i: (-i.score, i.created_at),
            reverse=False,
        )

    def _apply_status(self, insights: list[InsightSchema], user_id: UUID) -> list[InsightSchema]:
        state = self._state(user_id)
        result: list[InsightSchema] = []
        for insight in insights:
            if insight.id in state.dismissed:
                status: InsightStatus = "dismissed"
            elif insight.id in state.completed:
                status = "completed"
            else:
                status = "active"
            result.append(insight.model_copy(update={"status": status}))
        return result

    def _active_only(self, insights: list[InsightSchema]) -> list[InsightSchema]:
        return [i for i in insights if i.status == "active"]

    async def get_insights(self, user: User) -> InsightListResponse:
        generated = await self._generate_insights(user)
        with_status = self._apply_status(generated, user.id)
        active = self._active_only(with_status)
        return InsightListResponse(insights=active, total=len(active))

    async def get_high_priority(self, user: User, limit: int = 5) -> InsightListResponse:
        generated = await self._generate_insights(user)
        with_status = self._apply_status(generated, user.id)
        active = self._active_only(with_status)
        high = [i for i in active if i.severity in ("high", "medium", "warning")]
        if not high:
            high = active
        return InsightListResponse(insights=high[:limit], total=len(high[:limit]))

    async def get_history(self, user: User) -> InsightListResponse:
        state = self._state(user.id)
        history = sorted(state.history, key=lambda i: i.created_at, reverse=True)
        return InsightListResponse(insights=history, total=len(history))

    async def dismiss(self, user: User, insight_id: str) -> InsightActionResponse:
        generated = await self._generate_insights(user)
        insight = next((i for i in generated if i.id == insight_id), None)
        if insight is None:
            raise InsightNotFoundError()

        state = self._state(user.id)
        state.dismissed.add(insight_id)
        state.completed.discard(insight_id)
        dismissed = insight.model_copy(update={"status": "dismissed"})
        state.history.insert(0, dismissed)
        if len(state.history) > 100:
            state.history = state.history[:100]

        return InsightActionResponse(success=True, insight_id=insight_id, status="dismissed")

    async def complete(self, user: User, insight_id: str) -> InsightActionResponse:
        generated = await self._generate_insights(user)
        insight = next((i for i in generated if i.id == insight_id), None)
        if insight is None:
            raise InsightNotFoundError()

        state = self._state(user.id)
        state.completed.add(insight_id)
        state.dismissed.discard(insight_id)
        completed = insight.model_copy(update={"status": "completed"})
        state.history.insert(0, completed)
        if len(state.history) > 100:
            state.history = state.history[:100]

        return InsightActionResponse(success=True, insight_id=insight_id, status="completed")

    async def get_arthur_insights(self, user: User, limit: int = 5) -> list[ArthurInsightSchema]:
        response = await self.get_insights(user)
        return [to_arthur_insight(i) for i in response.insights[:limit]]
