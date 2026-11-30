"""Risk & analytics engine — Aladdin-style.

Computes portfolio-level risk metrics from the simulated price history:
volatility, Sharpe, Sortino, max drawdown, VaR / CVaR, beta, factor
exposure and a covariance-based correlation matrix.
"""
from __future__ import annotations

import numpy as np

from . import data

RISK_FREE = 0.20  # assumed annual risk-free rate (Toman)


def _annualized(returns: np.ndarray, periods: int = 252) -> dict:
    mu = float(np.mean(returns) * periods)
    vol = float(np.std(returns, ddof=1) * np.sqrt(periods))
    return mu, vol


def portfolio_risk(days: int = 365) -> dict:
    rets = data.portfolio_daily_returns(days)
    mu, vol = _annualized(rets)
    sharpe = (mu - RISK_FREE) / vol if vol else 0.0

    downside = rets[rets < 0]
    sortino = (mu - RISK_FREE) / (float(np.std(downside, ddof=1) * np.sqrt(252)) if len(downside) > 1 else vol)

    _, vals = data.portfolio_series(days + 1)
    v = np.array(vals)
    peak = np.maximum.accumulate(v)
    drawdown = (v - peak) / peak
    max_dd = float(drawdown.min())
    dd_end = int(drawdown.argmin())
    dd_start = int(np.argmax(v[: dd_end + 1])) if dd_end > 0 else 0

    var_95 = float(np.percentile(rets, 5))
    cvar_95 = float(rets[rets <= var_95].mean()) if (rets <= var_95).any() else var_95

    # beta vs equal-weight market proxy (all ETFs)
    mkt = np.mean([data.returns(e.symbol, days) for e in data.ETFS], axis=0)
    beta = float(np.cov(rets, mkt)[0, 1] / np.var(mkt, ddof=1)) if np.var(mkt) else 0.0
    corr = float(np.corrcoef(rets, mkt)[0, 1]) if np.std(mkt) else 0.0

    total_ret = float(v[-1] / v[0] - 1)
    cagr = float((v[-1] / v[0]) ** (252 / len(rets)) - 1)

    return {
        "annual_return": round(mu * 100, 2),
        "annual_volatility": round(vol * 100, 2),
        "sharpe_ratio": round(sharpe, 2),
        "sortino_ratio": round(sortino, 2),
        "max_drawdown_pct": round(max_dd * 100, 2),
        "max_drawdown_period": {
            "from": data.DATES[-len(v) + dd_start].isoformat(),
            "to": data.DATES[-len(v) + dd_end].isoformat(),
        },
        "var_95_daily_pct": round(var_95 * 100, 2),
        "cvar_95_daily_pct": round(cvar_95 * 100, 2),
        "beta": round(beta, 2),
        "correlation_with_market": round(corr, 2),
        "total_return_pct": round(total_ret * 100, 2),
        "cagr_pct": round(cagr * 100, 2),
        "risk_free_rate_pct": RISK_FREE * 100,
        "risk_level": "متوسط" if vol < 0.18 else ("بالا" if vol > 0.28 else "متوسط رو به بالا"),
    }


def correlation_matrix(symbols: list[str] | None = None) -> dict:
    syms = symbols or [e.symbol for e in data.ETFS]
    mat = np.array([data.returns(s, 365) for s in syms])
    corr = np.corrcoef(mat)
    return {
        "symbols": syms,
        "names": [data.ETF_BY_SYMBOL[s].name for s in syms],
        "matrix": [[round(float(x), 2) for x in row] for row in corr],
    }


# Target allocations per risk profile (category -> weight %)
TARGETS = {
    "محافظه‌کار": {"درآمد ثابت": 60, "مختلط": 20, "سهامی": 15, "طلا": 5},
    "متعادل": {"درآمد ثابت": 35, "مختلط": 15, "سهامی": 40, "طلا": 10},
    "تهاجمی": {"درآمد ثابت": 15, "مختلط": 10, "سهامی": 60, "طلا": 15},
}


def allocation_by_category() -> dict[str, float]:
    total = data.portfolio_value()
    out: dict[str, float] = {}
    for h in data.PORTFOLIO:
        cat = h.etf.category
        out[cat] = out.get(cat, 0.0) + h.value / total * 100
    out["نقد"] = data.CASH_TOMAN / total * 100
    return {k: round(v, 1) for k, v in out.items()}


def rebalance(profile: str = "متعادل") -> dict:
    """Suggest trades to move current category mix toward the target mix."""
    target = TARGETS.get(profile, TARGETS["متعادل"])
    current = allocation_by_category()
    total = data.portfolio_value()
    trades = []
    for cat, tgt in target.items():
        cur = current.get(cat, 0.0)
        delta_pct = tgt - cur
        delta_toman = delta_pct / 100 * total
        if abs(delta_pct) >= 1.0:
            trades.append({
                "category": cat,
                "action": "خرید" if delta_toman > 0 else "فروش",
                "amount_toman": round(abs(delta_toman)),
                "from_pct": round(cur, 1),
                "to_pct": tgt,
            })
    trades.sort(key=lambda t: -t["amount_toman"])
    drift = sum(abs(current.get(c, 0) - t) for c, t in target.items()) / 2
    return {
        "profile": profile,
        "target": target,
        "current": current,
        "trades": trades,
        "drift_pct": round(drift, 1),
        "needs_rebalance": drift > 5,
        "note": "پیشنهاد ری‌بالانس بر اساس انحراف از تخصیص هدف محاسبه شده است.",
    }


def stress_test() -> list[dict]:
    """Scenario analysis — Aladdin-style stress tests."""
    risk = portfolio_risk()
    vol = risk["annual_volatility"] / 100
    scenarios = [
        {"name": "ریزش شدید بازار", "shock": -0.35, "prob": "۵٪", "desc": "افت ۳۵ درصدی بازار سهام در یک ماه"},
        {"name": "تورم بالا", "shock": -0.12, "prob": "۲۰٪", "desc": "جهش تورم و افت ارزش واقعی دارایی‌ها"},
        {"name": "رکود اقتصادی", "shock": -0.22, "prob": "۱۰٪", "desc": "رکود همراه با افت سودآوری شرکت‌ها"},
        {"name": "رونق بازار", "shock": 0.30, "prob": "۱۵٪", "desc": "رشد پرقدرت بازار و افزایش ارزش پورتفو"},
        {"name": "شوک ارزی", "shock": -0.18, "prob": "۲۵٪", "desc": "نوسان شدید نرخ ارز و اثر بر دارایی‌های ریالی"},
    ]
    out = []
    for s in scenarios:
        impact = s["shock"] * (1 - 0.35)  # diversified portfolio dampens single-market shock
        out.append({
            **s,
            "estimated_impact_pct": round(impact * 100, 1),
            "estimated_value_change": round(data.portfolio_value() * impact),
            "severity": "بالا" if impact < -0.2 else ("متوسط" if impact < -0.08 else "کم"),
        })
    return out


def factor_exposure() -> list[dict]:
    """Rough factor decomposition of the portfolio by category."""
    cats = allocation_by_category()
    factors = [
        {"factor": "بازار سهام", "exposure": cats.get("سهامی", 0) + cats.get("مختلط", 0) * 0.5},
        {"factor": "نرخ بهره / درآمد ثابت", "exposure": cats.get("درآمد ثابت", 0) + cats.get("مختلط", 0) * 0.5},
        {"factor": "طلا و تورم", "exposure": cats.get("طلا", 0)},
        {"factor": "نقدینگی", "exposure": cats.get("نقد", 0)},
    ]
    return [{"factor": f["factor"], "exposure_pct": round(f["exposure"], 1)} for f in factors]
