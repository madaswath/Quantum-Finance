from fastapi import APIRouter

from app.routes import (
    admin,
    advisor,
    auth,
    categorization_rules,
    dashboard,
    feedback,
    insights,
    notifications,
    transactions,
    user_profiles,
    wallet,
)


def build_api_router() -> APIRouter:
    api_router = APIRouter()
    api_router.include_router(auth.router)
    api_router.include_router(dashboard.router)
    api_router.include_router(insights.router)
    api_router.include_router(notifications.router)
    api_router.include_router(transactions.router)
    api_router.include_router(advisor.router)
    api_router.include_router(categorization_rules.router)
    api_router.include_router(user_profiles.router)
    api_router.include_router(wallet.router)
    api_router.include_router(admin.router, prefix="/admin")
    api_router.include_router(feedback.router)
    return api_router
