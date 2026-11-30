from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from .. import analytics, services
from ..auth import get_current_user
from ..db import get_db
from ..models import User

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/risk")
def risk(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return analytics.portfolio_risk(services.get_holdings(db, user), user.cash_toman)


@router.get("/correlation")
def correlation():
    return analytics.correlation_matrix()


@router.get("/rebalance")
def rebalance(profile: str = Query("متعادل"), db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return analytics.rebalance(services.get_holdings(db, user), user.cash_toman, profile)


@router.get("/stress-test")
def stress(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return {"scenarios": analytics.stress_test(services.get_holdings(db, user), user.cash_toman)}


@router.get("/factors")
def factors(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return {"factors": analytics.factor_exposure(services.get_holdings(db, user), user.cash_toman)}
