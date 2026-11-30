import math

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import data, services
from ..auth import get_current_user
from ..db import get_db
from ..models import Holding, Transaction, User

router = APIRouter(prefix="/api/portfolio", tags=["portfolio"])


@router.get("")
def portfolio(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    holdings = services.get_holdings(db, user)
    total = services.portfolio_value(holdings, user.cash_toman)
    cost = services.portfolio_cost(holdings, user.cash_toman)
    out = []
    for h in sorted(holdings, key=lambda x: -x.value):
        out.append({
            "symbol": h.symbol, "name": h.name, "category": h.category,
            "units": h.units, "avg_cost": round(h.avg_cost), "price": round(h.price),
            "value": round(h.value), "weight_pct": round(h.value / total * 100, 1) if total else 0,
            "pnl": round(h.pnl), "pnl_pct": round(h.pnl_pct * 100, 1),
        })
    return {
        "total_value": round(total),
        "total_cost": round(cost),
        "total_pnl": round(total - cost),
        "total_pnl_pct": round((total / cost - 1) * 100, 1) if cost else 0,
        "cash": user.cash_toman,
        "cash_pct": round(user.cash_toman / total * 100, 1) if total else 0,
        "holdings": out,
    }


@router.get("/history")
def history(days: int = 365, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    holdings = services.get_holdings(db, user)
    dates, values = services.portfolio_series(holdings, user.cash_toman, days)
    return {"dates": dates, "values": values}


@router.get("/summary")
def summary(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    holdings = services.get_holdings(db, user)
    total = services.portfolio_value(holdings, user.cash_toman)
    cost = services.portfolio_cost(holdings, user.cash_toman)
    dates, values = services.portfolio_series(holdings, user.cash_toman, 365)
    best = max(holdings, key=lambda h: h.pnl_pct) if holdings else None
    worst = min(holdings, key=lambda h: h.pnl_pct) if holdings else None
    return {
        "total_value": round(total),
        "pnl_pct": round((total / cost - 1) * 100, 1) if cost else 0,
        "pnl_toman": round(total - cost),
        "history_1y": {"dates": dates, "values": values},
        "best_performer": {"symbol": best.symbol, "name": best.name, "pnl_pct": round(best.pnl_pct * 100, 1)} if best else None,
        "worst_performer": {"symbol": worst.symbol, "name": worst.name, "pnl_pct": round(worst.pnl_pct * 100, 1)} if worst else None,
        "holdings_count": len(holdings),
    }


class CashIn(BaseModel):
    amount: float
    operation: str = "deposit"  # deposit | withdraw


@router.post("/cash")
def cash_operation(body: CashIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not math.isfinite(body.amount) or body.amount <= 0:
        raise HTTPException(400, "مبلغ باید یک عدد معتبر و بیشتر از صفر باشد")
    if body.operation not in {"deposit", "withdraw"}:
        raise HTTPException(400, "عملیات نامعتبر است")
    if body.operation == "withdraw" and body.amount > user.cash_toman:
        raise HTTPException(400, "موجودی نقد برای برداشت کافی نیست")
    user.cash_toman += body.amount if body.operation == "deposit" else -body.amount
    db.add(Transaction(user_id=user.id, etf_symbol=None, tx_type=body.operation,
                       units=0, price=0, amount=body.amount))
    db.commit()
    return {"message": "عملیات نقدی ثبت شد", "cash": round(user.cash_toman)}


class TradeIn(BaseModel):
    symbol: str
    units: float  # positive = buy, negative = sell


@router.post("/trade")
def trade(body: TradeIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    sym = body.symbol.upper()
    if sym not in data.ETF_BY_SYMBOL:
        raise HTTPException(404, "صندوق یافت نشد")
    if not math.isfinite(body.units) or body.units == 0:
        raise HTTPException(400, "تعداد واحد باید یک عدد معتبر و غیرصفر باشد")
    price = services.cached_price(db, sym)
    amount = abs(body.units) * price

    holding = db.query(Holding).filter(Holding.user_id == user.id, Holding.etf_symbol == sym).first()

    if body.units > 0:  # buy
        if amount > user.cash_toman:
            raise HTTPException(400, "نقد کافی برای این خرید وجود ندارد")
        user.cash_toman -= amount
        if holding:
            holding.avg_cost = (holding.avg_cost * holding.units + amount) / (holding.units + body.units)
            holding.units += body.units
        else:
            db.add(Holding(user_id=user.id, etf_symbol=sym, units=body.units, avg_cost=price))
        tx_type = "buy"
    else:  # sell
        if not holding or holding.units < abs(body.units):
            raise HTTPException(400, "واحد کافی برای فروش وجود ندارد")
        user.cash_toman += amount
        holding.units += body.units  # units is negative
        if holding.units <= 0:
            db.delete(holding)
        tx_type = "sell"

    db.add(Transaction(user_id=user.id, etf_symbol=sym, tx_type=tx_type,
                     units=abs(body.units), price=price, amount=amount))
    db.commit()
    return {"message": "معامله با موفقیت ثبت شد", "tx_type": tx_type, "amount": round(amount)}


@router.get("/transactions")
def transactions(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = (db.query(Transaction).filter(Transaction.user_id == user.id)
            .order_by(Transaction.created_at.desc(), Transaction.id.desc()).limit(50).all())
    return {"transactions": [{
        "id": t.id, "symbol": t.etf_symbol, "type": t.tx_type, "units": t.units,
        "price": round(t.price), "amount": round(t.amount),
        "created_at": t.created_at.isoformat() if t.created_at else None,
    } for t in rows]}
