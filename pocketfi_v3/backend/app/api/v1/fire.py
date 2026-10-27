from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.entitlements import (
    earned_access_snapshot,
    has_feature,
    require_feature,
    try_consume_earned_monte_carlo,
)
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
    user_id = current_user["user_id"]
    if not has_feature(db, user_id, "monte_carlo_fire"):
        if not try_consume_earned_monte_carlo(db, user_id):
            earned = earned_access_snapshot(db, user_id)
            if earned["monte_carlo_weekly"]["unlocked"]:
                require_feature(
                    db,
                    user_id,
                    "monte_carlo_fire",
                    message=(
                        "This week's earned FIRE simulation is used. "
                        "A new one opens next week. Pro runs it on every visit to Goals."
                    ),
                )
            require_feature(db, user_id, "monte_carlo_fire")
    try:
        return run_monte_carlo_fire(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
