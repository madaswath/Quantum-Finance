import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ValidationError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.finance import Goal
from app.schemas.finance import GoalBase, GoalResponse, FIRESimulationRequest, FIRESimulationResponse
from app.services.fire_service import calculate_fire_metrics
from app.services.financial_planner_service import calculate_master_financial_plan
from app.services.user_financial_metrics import load_user_financial_inputs
from app.core.entitlements import check_numeric_limit, get_plan_tier
from app.services.conversion_funnel_service import seed_goal_from_intent

router = APIRouter(prefix="/goals", tags=["Goals & FIRE Simulator"])

@router.get("", response_model=List[GoalResponse])
def list_goals(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    goals = db.query(Goal).filter(Goal.user_id == user_id).all()
    results = []
    current_year = 2026
    
    for g in goals:
        years = max(1, int(g.target_year) - current_year)
        adjusted_target = float(g.target_amount) * ((1 + (float(g.inflation_rate) / 100.0)) ** years)
        pct = min(100.0, (float(g.current_amount) / max(1.0, adjusted_target)) * 100.0)
        
        results.append(GoalResponse(
            id=g.id,
            user_id=g.user_id,
            title=g.title,
            target_amount=float(g.target_amount),
            current_amount=float(g.current_amount),
            target_year=int(g.target_year),
            inflation_rate=float(g.inflation_rate),
            monthly_sip=float(g.monthly_sip or 0.0),
            adjusted_target_amount=round(adjusted_target, 2),
            percentage_achieved=round(pct, 1),
            created_at=g.created_at
        ))
    return results

@router.post("", response_model=GoalResponse)
def create_goal(
    payload: GoalBase,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    existing_count = db.query(Goal).filter(Goal.user_id == user_id).count()
    check_numeric_limit(db, user_id, "goals", existing_count)

    goal = Goal(
        user_id=user_id,
        title=payload.title,
        target_amount=payload.target_amount,
        current_amount=payload.current_amount,
        target_year=payload.target_year,
        inflation_rate=payload.inflation_rate,
        monthly_sip=payload.monthly_sip
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)

    years = max(1, payload.target_year - 2026)
    adjusted_target = payload.target_amount * ((1 + (payload.inflation_rate / 100.0)) ** years)
    pct = min(100.0, (payload.current_amount / max(1.0, adjusted_target)) * 100.0)

    return GoalResponse(
        id=goal.id,
        user_id=goal.user_id,
        title=goal.title,
        target_amount=float(goal.target_amount),
        current_amount=float(goal.current_amount),
        target_year=int(goal.target_year),
        inflation_rate=float(goal.inflation_rate),
        monthly_sip=float(goal.monthly_sip or 0.0),
        adjusted_target_amount=round(adjusted_target, 2),
        percentage_achieved=round(pct, 1),
        created_at=goal.created_at
    )

@router.put("/{id}", response_model=GoalResponse)
async def update_goal(
    id: str,
    request: Request,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(str(id))
    except (ValueError, TypeError, AttributeError):
        parsed_id = id
    goal = db.query(Goal).filter(Goal.id == parsed_id, Goal.user_id == user_id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    try:
        payload = GoalBase.model_validate(await request.json())
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors()) from exc

    goal.title = payload.title
    goal.target_amount = payload.target_amount
    goal.current_amount = payload.current_amount
    goal.target_year = payload.target_year
    goal.inflation_rate = payload.inflation_rate
    goal.monthly_sip = payload.monthly_sip
    db.commit()
    db.refresh(goal)

    years = max(1, payload.target_year - 2026)
    adjusted_target = payload.target_amount * ((1 + (payload.inflation_rate / 100.0)) ** years)
    pct = min(100.0, (payload.current_amount / max(1.0, adjusted_target)) * 100.0)

    return GoalResponse(
        id=goal.id,
        user_id=goal.user_id,
        title=goal.title,
        target_amount=float(goal.target_amount),
        current_amount=float(goal.current_amount),
        target_year=int(goal.target_year),
        inflation_rate=float(goal.inflation_rate),
        monthly_sip=float(goal.monthly_sip or 0.0),
        adjusted_target_amount=round(adjusted_target, 2),
        percentage_achieved=round(pct, 1),
        created_at=goal.created_at
    )

@router.delete("/{id}")
def delete_goal(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(str(id))
    except (ValueError, TypeError, AttributeError):
        parsed_id = id
    goal = db.query(Goal).filter(Goal.id == parsed_id, Goal.user_id == user_id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    db.delete(goal)
    db.commit()
    return {"message": "Goal deleted successfully", "status": "success"}

@router.get("/master-planner-summary")
def get_master_planner_summary(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    inputs = load_user_financial_inputs(db, user_id)

    plan = calculate_master_financial_plan(
        monthly_inflows=inputs["monthly_inflows"],
        monthly_outflows=inputs["monthly_outflows"],
        current_age=inputs["current_age"],
        retire_age=inputs["retire_age"],
        current_net_worth=inputs["net_worth"],
        liquid_assets=inputs["liquid_assets"],
        goals=inputs["goals"],
    )
    plan["cashflow_summary"]["budget_living_monthly"] = inputs["budget_living_monthly"]
    plan["cashflow_summary"]["spent_living_monthly"] = inputs["spent_living_monthly"]
    return plan

@router.post("/fire-simulate", response_model=FIRESimulationResponse)
def simulate_fire(
    payload: FIRESimulationRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return calculate_fire_metrics(payload)


class SeedFromIntentRequest(BaseModel):
    intent: str
    payload: dict = {}


@router.post("/seed-from-intent")
def seed_goal_from_calculator_intent(
    body: SeedFromIntentRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Post-signup goal initialization from public tool/learn funnel."""
    return seed_goal_from_intent(db, current_user["user_id"], body.intent, body.payload)
