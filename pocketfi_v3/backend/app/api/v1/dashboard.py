from fastapi import APIRouter, Depends, Query
from datetime import date
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.dashboard_service import build_dashboard_summary, build_dashboard_analytics
from app.services.financial_health_service import build_financial_snapshot, calculate_financial_health_score
from app.services.insight_service import build_proactive_insights
from app.services.monthly_review_service import build_monthly_review
from app.services.financial_intelligence_engine import build_financial_intelligence
from app.services.snapshot_service import list_net_worth_history, record_net_worth_snapshot
from app.core.entitlements import get_entitlements_summary, has_feature
from app.services.cache_service import dashboard_cache_key, get_json, intelligence_cache_key, set_json
from app.services.financial_cache_token import financial_cache_token

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(
    range_key: str = Query("ytd", alias="range"),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    cache_key = dashboard_cache_key(user_id, range_key)
    cache_token = financial_cache_token(db, user_id)
    cached = get_json(cache_key)
    if cached and cached.get("_cache_token") == cache_token:
        return cached

    record_net_worth_snapshot(db, user_id)
    summary = build_dashboard_summary(db, user_id, range_key)
    summary["health_score"] = calculate_financial_health_score(db, user_id)
    summary["insights"] = build_proactive_insights(db, user_id)
    summary["entitlements"] = get_entitlements_summary(db, user_id)
    if has_feature(db, user_id, "net_worth_history"):
        summary["net_worth_history"] = list_net_worth_history(db, user_id, limit=180)
    summary["_cache_token"] = cache_token
    set_json(cache_key, summary, ttl_seconds=180)
    return summary


@router.get("/analytics")
def get_dashboard_analytics(
    range_key: str = Query("ytd", alias="range"),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return build_dashboard_analytics(db, current_user["user_id"], range_key)


@router.get("/health-score")
def get_health_score(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return calculate_financial_health_score(db, current_user["user_id"])


@router.get("/financial-snapshot")
def get_financial_snapshot(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    record_net_worth_snapshot(db, user_id)
    return build_financial_snapshot(db, user_id)


@router.get("/net-worth-history")
def get_net_worth_history(
    limit: int = Query(365, ge=1, le=730),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    if not has_feature(db, user_id, "net_worth_history"):
        return {"locked": True, "history": list_net_worth_history(db, user_id, limit=min(limit, 30))}
    return {"locked": False, "history": list_net_worth_history(db, user_id, limit=limit)}


@router.get("/insights")
def get_proactive_insights(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {"insights": build_proactive_insights(db, current_user["user_id"])}


@router.get("/intelligence")
def get_financial_intelligence(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Decision-support layer: what changed, what matters, what to do next."""
    user_id = current_user["user_id"]
    cache_key = intelligence_cache_key(user_id)
    cache_token = financial_cache_token(db, user_id)
    cached = get_json(cache_key)
    if cached and cached.get("_cache_token") == cache_token:
        return cached
    record_net_worth_snapshot(db, user_id)
    payload = build_financial_intelligence(db, user_id)
    payload["_cache_token"] = cache_token
    set_json(cache_key, payload, ttl_seconds=120)
    return payload


@router.get("/monthly-review")
def get_monthly_review(
    year: int | None = None,
    month: int | None = None,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    y = year or today.year
    m = month or today.month
    return build_monthly_review(db, current_user["user_id"], y, m)
