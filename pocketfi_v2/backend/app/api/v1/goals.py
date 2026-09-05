from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.finance import Goal, Account, Transaction, Asset
from app.schemas.finance import GoalBase, GoalResponse, FIRESimulationRequest, FIRESimulationResponse
from app.services.fire_service import calculate_fire_metrics
from app.services.financial_planner_service import calculate_master_financial_plan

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
def update_goal(
    id: str,
    payload: GoalBase,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    goal = db.query(Goal).filter(Goal.id == id, Goal.user_id == user_id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")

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
    goal = db.query(Goal).filter(Goal.id == id, Goal.user_id == user_id).first()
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

    # Calculate user cashflows from transactions
    income_sum = db.query(func.coalesce(func.sum(Transaction.amount), 0))\
        .filter(Transaction.user_id == user_id, Transaction.type == "income").scalar()
    expense_sum = db.query(func.coalesce(func.sum(Transaction.amount), 0))\
        .filter(Transaction.user_id == user_id, Transaction.type == "expense").scalar()

    inflows = float(income_sum) if float(income_sum) > 0 else 350000.0
    outflows = float(expense_sum) if float(expense_sum) > 0 else 190000.0

    # Calculate liquid assets
    liquid_sum = db.query(func.coalesce(func.sum(Account.balance), 0))\
        .filter(Account.user_id == user_id, Account.type.in_(["bank", "cash", "wallet"])).scalar()
    liquid_assets = float(liquid_sum) if float(liquid_sum) > 0 else 1820500.0

    # Total net worth
    total_assets = db.query(func.coalesce(func.sum(Asset.current_value), 0)).filter(Asset.user_id == user_id).scalar()
    net_worth = float(total_assets) + liquid_assets

    # Fetch user goals
    raw_goals = db.query(Goal).filter(Goal.user_id == user_id).all()
    goals_list = [
        {
            "id": str(g.id),
            "title": g.title,
            "target_amount": float(g.target_amount),
            "current_amount": float(g.current_amount),
            "target_year": int(g.target_year),
            "inflation_rate": float(g.inflation_rate),
            "monthly_sip": float(g.monthly_sip or 0.0)
        }
        for g in raw_goals
    ]

    return calculate_master_financial_plan(
        monthly_inflows=inflows,
        monthly_outflows=outflows,
        current_age=30,
        retire_age=50,
        current_net_worth=net_worth,
        liquid_assets=liquid_assets,
        goals=goals_list
    )

@router.post("/fire-simulate", response_model=FIRESimulationResponse)
def simulate_fire(
    payload: FIRESimulationRequest,
    current_user: dict = Depends(get_current_user)
):
    return calculate_fire_metrics(payload)
