from fastapi import APIRouter, HTTPException, Request

from app.core.rate_limiter import check_rate_limit
from app.schemas.public_calculators import (
    AssetAllocationRequest,
    EmergencyFundCalculatorRequest,
    EmiCalculatorRequest,
    GoalCalculatorRequest,
    NetWorthCalculatorRequest,
    PublicFireRequest,
    PublicHealthCheckRequest,
    SipCalculatorRequest,
)
from app.services import calculator_service

router = APIRouter(prefix="/public/calculators", tags=["Public Calculators"])


def _enforce_public_rate_limit(request: Request) -> None:
    exceeded, tier, limit, retry_after = check_rate_limit(request)
    if exceeded:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded ({tier}, {limit}/min). Retry in {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )


@router.get("")
def list_calculators(request: Request):
    _enforce_public_rate_limit(request)
    return {"calculators": calculator_service.list_public_calculators()}


@router.post("/fire")
def public_fire_calculator(payload: PublicFireRequest, request: Request):
    _enforce_public_rate_limit(request)
    return calculator_service.calculate_public_fire(payload)


@router.post("/retirement")
def public_retirement_calculator(payload: PublicFireRequest, request: Request):
    _enforce_public_rate_limit(request)
    return calculator_service.calculate_public_fire(payload)


@router.post("/sip")
def public_sip_calculator(payload: SipCalculatorRequest, request: Request):
    _enforce_public_rate_limit(request)
    return calculator_service.calculate_sip(payload)


@router.post("/step-up-sip")
def public_step_up_sip_calculator(payload: SipCalculatorRequest, request: Request):
    _enforce_public_rate_limit(request)
    payload.step_up_rate_pct = payload.step_up_rate_pct or 10.0
    return calculator_service.calculate_sip(payload)


@router.post("/goal")
def public_goal_calculator(payload: GoalCalculatorRequest, request: Request):
    _enforce_public_rate_limit(request)
    return calculator_service.calculate_goal(payload)


@router.post("/emi")
def public_emi_calculator(payload: EmiCalculatorRequest, request: Request):
    _enforce_public_rate_limit(request)
    return calculator_service.calculate_emi(payload)


@router.post("/emergency-fund")
def public_emergency_fund_calculator(payload: EmergencyFundCalculatorRequest, request: Request):
    _enforce_public_rate_limit(request)
    return calculator_service.calculate_emergency_fund(payload)


@router.post("/net-worth")
def public_net_worth_calculator(payload: NetWorthCalculatorRequest, request: Request):
    _enforce_public_rate_limit(request)
    return calculator_service.calculate_net_worth(payload)


@router.post("/health")
def public_health_calculator(payload: PublicHealthCheckRequest, request: Request):
    _enforce_public_rate_limit(request)
    result = calculator_service.calculate_public_health(payload)
    return {**result.model_dump(), "conversion": {"cta": "Track this in PocketFi", "signup_path": "/app/signup"}}


@router.post("/asset-allocation")
def public_asset_allocation_calculator(payload: AssetAllocationRequest, request: Request):
    _enforce_public_rate_limit(request)
    return calculator_service.calculate_asset_allocation(payload)
