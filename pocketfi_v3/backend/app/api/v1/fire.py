from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.entitlements import require_feature
from app.core.security import get_current_user
from app.schemas.finance import MonteCarloFireRequest, MonteCarloFireResponse
from app.services.monte_carlo_fire_service import run_monte_carlo_fire

router = APIRouter(prefix="/fire", tags=["FIRE Simulator"])


@router.post("/monte-carlo", response_model=MonteCarloFireResponse)
def simulate_monte_carlo_fire(
    payload: MonteCarloFireRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_feature(db, current_user["user_id"], "monte_carlo_fire")
    try:
        return run_monte_carlo_fire(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
