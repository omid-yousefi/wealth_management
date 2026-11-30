from fastapi import APIRouter, HTTPException, Query

from .. import data

router = APIRouter(prefix="/api/market", tags=["market"])


def _etf_card(e: data.ETF) -> dict:
    return {
        "symbol": e.symbol,
        "name": e.name,
        "category": e.category,
        "price": round(data.current_price(e.symbol)),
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


@router.get("/etfs")
def list_etfs(category: str = Query("همه")):
    items = [_etf_card(e) for e in data.ETFS if category == "همه" or e.category == category]
    return {"categories": data.CATEGORIES, "items": items, "count": len(items)}


@router.get("/etfs/{symbol}")
def etf_detail(symbol: str):
    e = data.ETF_BY_SYMBOL.get(symbol.upper())
    if not e:
        raise HTTPException(404, "صندوق یافت نشد")
    card = _etf_card(e)
    card["sparkline"] = [round(float(p)) for p in data.price_series(e.symbol)[-90:]]
    return card


@router.get("/etfs/{symbol}/history")
def etf_history(symbol: str, days: int = Query(365, ge=7, le=1095)):
    sym = symbol.upper()
    if sym not in data.ETF_BY_SYMBOL:
        raise HTTPException(404, "صندوق یافت نشد")
    prices = data.price_series(sym)[-days:]
    dates = [d.isoformat() for d in data.DATES[-days:]]
    return {"symbol": sym, "dates": dates, "prices": [round(float(p)) for p in prices]}
