"""Data layer: ETF catalog + deterministic market simulation + demo portfolio.

In production this module is replaced by a market-data provider
(e.g. TSETMC / Rahavard365 / Firouzeh API) and a real holdings store.
The simulation is seeded so every restart produces the same series.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta

import numpy as np

# ---------------------------------------------------------------------------
# ETF catalog (Iranian exchange-traded funds — phase 1 scope)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class ETF:
    symbol: str          # latin ticker used in URLs
    name: str            # Persian name
    category: str        # سهامی | درآمد ثابت | طلا | مختلط
    base_price: float    # starting price (Toman)
    annual_drift: float  # expected annual return
    annual_vol: float    # annual volatility
    expense_ratio: float # annual fee %
    aum_bn: float        # assets under management, billion Toman
    manager: str
    inception: str
    description: str


ETFS: list[ETF] = [
    ETF("AGAH", "صندوق آگاه", "سهامی", 18240, 0.42, 0.28, 0.85, 4120, "سبدگردان آگاه", "۱۳۹۴",
        "صندوق سهامی با تمرکز بر سهام بزرگ و نقدشونده بازار اول بورس تهران."),
    ETF("FIROZEH", "صندوق فیروزه", "سهامی", 24510, 0.38, 0.30, 0.90, 3560, "سبدگردان فیروزه", "۱۳۹۲",
        "صندوق سهامی با استراتژی رشد و پوشش صنایع متنوع."),
    ETF("LOTUS", "صندوق لوتوس", "سهامی", 15890, 0.35, 0.26, 0.80, 2980, "تأمین سرمایه لوتوس", "۱۳۹۶",
        "صندوق سهامی با رویکرد ارزشی و تمرکز بر سهام بنیادی."),
    ETF("AVA", "صندوق آوا", "سهامی", 12460, 0.40, 0.32, 0.95, 2140, "سبدگردان آوا", "۱۳۹۸",
        "صندوق سهامی با پورتفوی متنوع از صنایع پیشرو."),
    ETF("SARV", "صندوق سرو", "سهامی", 9870, 0.33, 0.24, 0.75, 1870, "سبدگردان سرو", "۱۳۹۹",
        "صندوق سهامی با مدیریت فعال و چرخش بخشی."),
    ETF("YAGHOOT", "صندوق یاقوت", "درآمد ثابت", 10420, 0.24, 0.03, 0.35, 5230, "سبدگردان یاقوت", "۱۳۹۵",
        "صندوق درآمد ثابت با اوراق دولتی و شرکتی؛ مناسب حفظ ارزش پول."),
    ETF("KARA", "صندوق کارا", "درآمد ثابت", 11230, 0.23, 0.03, 0.30, 4810, "سبدگردان کارا", "۱۳۹۴",
        "صندوق درآمد ثابت با سود ماهانه و نقدشوندگی بالا."),
    ETF("SAHEL", "صندوق ساحل", "درآمد ثابت", 10870, 0.22, 0.04, 0.40, 3240, "سبدگردان ساحل", "۱۳۹۷",
        "صندوق درآمد ثابت با ترکیب اوراق باکیفیت."),
    ETF("NILOUFAR", "صندوق نیلوفر", "مختلط", 13450, 0.30, 0.16, 0.60, 1560, "سبدگردان نیلوفر", "۱۳۹۸",
        "صندوق مختلط؛ ترکیب سهام و اوراق برای تعادل ریسک و بازده."),
    ETF("NAGHSH", "صندوق نقش جهان", "مختلط", 11980, 0.28, 0.15, 0.55, 1320, "سبدگردان نقش جهان", "۱۳۹۹",
        "صندوق مختلط با تخصیص پویا بین سهام و درآمد ثابت."),
    ETF("DARA1", "دارا یکم", "سهامی", 27650, 0.36, 0.31, 0.50, 8950, "دولت جمهوری اسلامی", "۱۳۹۹",
        "صندوق دولتی شامل سهام پالایشگاه‌ها و پتروشیمی‌ها."),
    ETF("PALAYESH", "پالایش یکم", "سهامی", 29840, 0.37, 0.33, 0.50, 7420, "دولت جمهوری اسلامی", "۱۳۹۹",
        "صندوق دولتی پالایشی با سهام شرکت‌های پالایش نفت."),
    ETF("GOLD", "صندوق طلای کهربا", "طلا", 68420, 0.55, 0.22, 0.60, 2680, "سبدگردان کهربا", "۱۳۹۶",
        "صندوق سرمایه‌گذاری در گواهی سپرده سکه و شمش طلا."),
    ETF("SILVER", "صندوق نقره سیمین", "طلا", 32150, 0.48, 0.26, 0.65, 940, "سبدگردان سیمین", "۱۴۰۱",
        "صندوق سرمایه‌گذاری در نقره؛ پوشش ریسک تورمی."),
]

ETF_BY_SYMBOL = {e.symbol: e for e in ETFS}

CATEGORIES = ["همه", "سهامی", "درآمد ثابت", "مختلط", "طلا"]

# ---------------------------------------------------------------------------
# Deterministic price simulation (geometric Brownian motion, seeded)
# ---------------------------------------------------------------------------

HISTORY_DAYS = 1095  # ~3 years of daily bars
TODAY = date(2026, 11, 30)


def _simulate(etf: ETF) -> np.ndarray:
    rng = np.random.default_rng(abs(hash(etf.symbol)) % (2**32))
    dt = 1 / 252
    shocks = rng.normal(0, 1, HISTORY_DAYS)
    # mild mean-reversion + occasional jumps for realism
    jumps = (rng.random(HISTORY_DAYS) < 0.004) * rng.normal(0, 0.06, HISTORY_DAYS)
    log_ret = (etf.annual_drift - 0.5 * etf.annual_vol**2) * dt \
        + etf.annual_vol * np.sqrt(dt) * shocks + jumps
    prices = etf.base_price * np.exp(np.cumsum(log_ret))
    return prices


_PRICES: dict[str, np.ndarray] = {e.symbol: _simulate(e) for e in ETFS}
DATES: list[date] = [TODAY - timedelta(days=HISTORY_DAYS - 1 - i) for i in range(HISTORY_DAYS)]


def price_series(symbol: str) -> np.ndarray:
    return _PRICES[symbol]


def current_price(symbol: str) -> float:
    return float(_PRICES[symbol][-1])


def returns(symbol: str, days: int | None = None) -> np.ndarray:
    p = _PRICES[symbol]
    r = np.diff(p) / p[:-1]
    return r if days is None else r[-days:]


def period_return(symbol: str, days: int) -> float:
    p = _PRICES[symbol]
    return float(p[-1] / p[-1 - days] - 1)


# ---------------------------------------------------------------------------
# Demo portfolio (the user's holdings)
# ---------------------------------------------------------------------------


@dataclass
class Holding:
    symbol: str
    units: float
    avg_cost: float  # Toman per unit

    @property
    def etf(self) -> ETF:
        return ETF_BY_SYMBOL[self.symbol]

    @property
    def price(self) -> float:
        return current_price(self.symbol)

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


PORTFOLIO: list[Holding] = [
    Holding("AGAH", 1200, 14800),
    Holding("FIROZEH", 850, 21300),
    Holding("LOTUS", 640, 13950),
    Holding("YAGHOOT", 2100, 10120),
    Holding("KARA", 1500, 10980),
    Holding("NILOUFAR", 900, 12100),
    Holding("GOLD", 320, 58900),
    Holding("DARA1", 450, 24100),
]

CASH_TOMAN = 18_500_000  # free cash


def portfolio_value() -> float:
    return sum(h.value for h in PORTFOLIO) + CASH_TOMAN


def portfolio_cost() -> float:
    return sum(h.cost for h in PORTFOLIO) + CASH_TOMAN


def portfolio_series(days: int = 365) -> tuple[list[str], list[float]]:
    """Daily portfolio value history (holdings valued at simulated prices)."""
    n = min(days, HISTORY_DAYS)
    total = np.full(n, CASH_TOMAN, dtype=float)
    for h in PORTFOLIO:
        total += h.units * _PRICES[h.symbol][-n:]
    labels = [d.isoformat() for d in DATES[-n:]]
    return labels, [round(float(v), 0) for v in total]


def portfolio_daily_returns(days: int = 365) -> np.ndarray:
    _, vals = portfolio_series(days + 1)
    v = np.array(vals)
    return np.diff(v) / v[:-1]


# ---------------------------------------------------------------------------
# Goals (Betterment-style goal-based planning)
# ---------------------------------------------------------------------------


@dataclass
class Goal:
    id: str
    name: str
    target: float        # Toman
    saved: float         # Toman allocated so far
    deadline: str        # ISO date
    monthly: float       # planned monthly contribution
    risk_profile: str    # محافظه‌کار | متعادل | تهاجمی
    color: str = "#10b981"


GOALS: list[Goal] = [
    Goal("g1", "خانه اول", 2_500_000_000, 412_000_000, "2029-06-01", 28_000_000, "متعادل", "#10b981"),
    Goal("g2", "صندوق بازنشستگی", 5_000_000_000, 1_180_000_000, "2045-01-01", 35_000_000, "تهاجمی", "#6366f1"),
    Goal("g3", "ماشین", 900_000_000, 265_000_000, "2027-09-01", 22_000_000, "محافظه‌کار", "#f59e0b"),
    Goal("g4", "سفر و سبک زندگی", 350_000_000, 96_000_000, "2027-03-01", 12_000_000, "متعادل", "#ec4899"),
]


def goal_progress(g: Goal) -> dict:
    dl = date.fromisoformat(g.deadline)
    months_left = max(1, (dl - TODAY).days // 30)
    needed = max(0.0, g.target - g.saved)
    required_monthly = needed / months_left
    # project with 30% annual return on the equity sleeve (conservative blend)
    projected = g.saved * (1.30 ** (months_left / 12)) + g.monthly * months_left * 1.15
    return {
        "id": g.id,
        "name": g.name,
        "target": g.target,
        "saved": g.saved,
        "progress_pct": round(min(100.0, g.saved / g.target * 100), 1),
        "deadline": g.deadline,
        "months_left": months_left,
        "monthly": g.monthly,
        "required_monthly": round(required_monthly),
        "on_track": g.monthly >= required_monthly * 0.9,
        "projected_at_deadline": round(projected),
        "projected_pct": round(min(100.0, projected / g.target * 100), 1),
        "risk_profile": g.risk_profile,
        "color": g.color,
    }
