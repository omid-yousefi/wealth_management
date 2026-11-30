from fastapi import APIRouter

from .. import data

router = APIRouter(prefix="/api/portfolio", tags=["portfolio"])


@router.get("")
def portfolio():
    total = data.portfolio_value()
    holdings = []
    for h in sorted(data.PORTFOLIO, key=lambda x: -x.value):
        holdings.append({
            "symbol": h.symbol,
            "name": h.etf.name,
            "category": h.etf.category,
            "units": h.units,
            "avg_cost": round(h.avg_cost),
            "price": round(h.price),
            "value": round(h.value),
            "weight_pct": round(h.value / total * 100, 1),
            "pnl": round(h.pnl),
            "pnl_pct": round(h.pnl_pct * 100, 1),
        })
    return {
        "total_value": round(total),
        "total_cost": round(data.portfolio_cost()),
        "total_pnl": round(total - data.portfolio_cost()),
        "total_pnl_pct": round((total / data.portfolio_cost() - 1) * 100, 1),
        "cash": data.CASH_TOMAN,
        "cash_pct": round(data.CASH_TOMAN / total * 100, 1),
        "holdings": holdings,
    }


@router.get("/history")
def history(days: int = 365):
    dates, values = data.portfolio_series(days)
    return {"dates": dates, "values": values}


@router.get("/summary")
def summary():
    total = data.portfolio_value()
    cost = data.portfolio_cost()
    dates, values = data.portfolio_series(365)
    best = max(data.PORTFOLIO, key=lambda h: h.pnl_pct)
    worst = min(data.PORTFOLIO, key=lambda h: h.pnl_pct)
    return {
        "total_value": round(total),
        "pnl_pct": round((total / cost - 1) * 100, 1),
        "pnl_toman": round(total - cost),
        "history_1y": {"dates": dates, "values": values},
        "best_performer": {"symbol": best.symbol, "name": best.etf.name, "pnl_pct": round(best.pnl_pct * 100, 1)},
        "worst_performer": {"symbol": worst.symbol, "name": worst.etf.name, "pnl_pct": round(worst.pnl_pct * 100, 1)},
        "holdings_count": len(data.PORTFOLIO),
    }
