from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import data
from ..db import get_db
from ..models import ETF, PriceBar


def _etf_card(e: ETF, db: Session) -> dict:
    cached = (db.query(PriceBar.price).filter(PriceBar.symbol == e.symbol)
              .order_by(PriceBar.bar_date.desc()).first())
    price = float(cached[0]) if cached else data.current_price(e.symbol)
    return {
        "symbol": e.symbol,
        "name": e.name,
        "category": e.category,
        "price": round(price),
        "change_1d_pct": round(data.period_return(e.symbol, 1) * 100, 2),
        "return_1m_pct": round(data.period_return(e.symbol, 21) * 100, 1),
        "return_3m_pct": round(data.period_return(e.symbol, 63) * 100, 1),
        "return_1y_pct": round(data.period_return(e.symbol, 252) * 100, 1),
        "expense_ratio": e.expense_ratio,
        "aum_bn": e.aum_bn,
        "manager": e.manager,
        "inception": e.inception,
        "description": e.description,
        "annual_volatility_pct": round(e.annual_vol * 100, 1),
    }


router = APIRouter(prefix="/api/market", tags=["market"])


@router.get("/etfs")
def list_etfs(category: str = Query("همه"), db: Session = Depends(get_db)):
    q = db.query(ETF)
    if category != "همه":
        q = q.filter(ETF.category == category)
    items = [_etf_card(e, db) for e in q.all()]
    return {"categories": data.CATEGORIES, "items": items, "count": len(items)}


@router.get("/etfs/{symbol}")
def etf_detail(symbol: str, db: Session = Depends(get_db)):
    e = db.get(ETF, symbol.upper())
    if not e:
        raise HTTPException(404, "صندوق یافت نشد")
    card = _etf_card(e, db)
    card["sparkline"] = [round(float(p)) for p in data.price_series(e.symbol)[-90:]]
    return card


@router.get("/etfs/{symbol}/history")
def etf_history(symbol: str, days: int = Query(365, ge=7, le=1095), db: Session = Depends(get_db)):
    sym = symbol.upper()
    if not db.get(ETF, sym):
        raise HTTPException(404, "صندوق یافت نشد")
    # Prefer the cached price bars; fall back to the simulation engine.
    bars = (db.query(PriceBar)
            .filter(PriceBar.symbol == sym)
            .order_by(PriceBar.bar_date.desc())
            .limit(days).all())
    if len(bars) >= 7:
        bars = sorted(bars, key=lambda b: b.bar_date)
        return {"symbol": sym, "dates": [b.bar_date.isoformat() for b in bars],
                "prices": [round(b.price) for b in bars]}
    prices = data.price_series(sym)[-days:]
    dates = [d.isoformat() for d in data.DATES[-days:]]
    return {"symbol": sym, "dates": dates, "prices": [round(float(p)) for p in prices]}
