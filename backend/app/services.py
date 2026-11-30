"""Portfolio service layer — computes portfolio metrics from DB holdings
valued at (simulated) market prices."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from sqlalchemy.orm import Session

from . import data
from .models import Holding, PriceBar, User


@dataclass
class HoldingView:
    symbol: str
    name: str
    category: str
    units: float
    avg_cost: float
    price: float

    @property
    def value(self) -> float:
        return self.units * self.price

    @property
    def cost(self) -> float:
        return self.units * self.avg_cost

    @property
    def pnl(self) -> float:
        return self.value - self.cost

    @property
    def pnl_pct(self) -> float:
        return self.pnl / self.cost if self.cost else 0.0


def cached_price(db: Session, symbol: str) -> float:
    row = (db.query(PriceBar.price).filter(PriceBar.symbol == symbol)
           .order_by(PriceBar.bar_date.desc()).first())
    return float(row[0]) if row else data.current_price(symbol)


def get_holdings(db: Session, user: User) -> list[HoldingView]:
    rows = db.query(Holding).filter(Holding.user_id == user.id).all()
    views = []
    for h in rows:
        etf = data.ETF_BY_SYMBOL.get(h.etf_symbol)
        if not etf:
            continue
        current = cached_price(db, h.etf_symbol)
        views.append(HoldingView(
            symbol=h.etf_symbol, name=etf.name, category=etf.category,
            units=h.units, avg_cost=h.avg_cost, price=current,
        ))
    return views


def portfolio_value(holdings: list[HoldingView], cash: float) -> float:
    return sum(h.value for h in holdings) + cash


def portfolio_cost(holdings: list[HoldingView], cash: float) -> float:
    return sum(h.cost for h in holdings) + cash


def portfolio_series(holdings: list[HoldingView], cash: float, days: int = 365):
    n = min(days, data.HISTORY_DAYS)
    total = np.full(n, cash, dtype=float)
    for h in holdings:
        total += h.units * data.price_series(h.symbol)[-n:]
    labels = [d.isoformat() for d in data.DATES[-n:]]
    return labels, [round(float(v), 0) for v in total]


def portfolio_daily_returns(holdings: list[HoldingView], cash: float, days: int = 365) -> np.ndarray:
    _, vals = portfolio_series(holdings, cash, days + 1)
    v = np.array(vals, dtype=float)
    return np.divide(np.diff(v), v[:-1], out=np.zeros_like(v[1:]), where=v[:-1] != 0)


def allocation_by_category(holdings: list[HoldingView], cash: float) -> dict[str, float]:
    total = portfolio_value(holdings, cash)
    out: dict[str, float] = {}
    if total <= 0:
        return out
    for h in holdings:
        out[h.category] = out.get(h.category, 0.0) + h.value / total * 100
    out["نقد"] = cash / total * 100
    return {k: round(v, 1) for k, v in out.items()}
