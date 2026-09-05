from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.dashboard_service import build_dashboard_summary

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(
    range_key: str = Query("ytd", alias="range"),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return build_dashboard_summary(db, current_user["user_id"], range_key)
