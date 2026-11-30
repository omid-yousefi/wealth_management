from fastapi import APIRouter, Query

from .. import analytics

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/risk")
def risk():
    return analytics.portfolio_risk()


@router.get("/correlation")
def correlation():
    return analytics.correlation_matrix()


@router.get("/rebalance")
def rebalance(profile: str = Query("متعادل")):
    return analytics.rebalance(profile)


@router.get("/stress-test")
def stress():
    return {"scenarios": analytics.stress_test()}


@router.get("/factors")
def factors():
    return {"factors": analytics.factor_exposure()}
