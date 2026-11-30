"""Market data layer: ETF catalog + deterministic price simulation.

The ETF catalog is seeded into the database (see seed.py). Prices are
simulated with a seeded geometric Brownian motion so every restart produces
the same series; in production this module is replaced by a real market-data
provider (TSETMC / Rahavard365) and the PriceBar cache table.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
import zlib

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
    rng = np.random.default_rng(zlib.crc32(etf.symbol.encode("utf-8")) & 0xFFFFFFFF)
    dt = 1 / 252
    shocks = rng.normal(0, 1, HISTORY_DAYS)
    jumps = (rng.random(HISTORY_DAYS) < 0.004) * rng.normal(0, 0.06, HISTORY_DAYS)
    log_ret = (etf.annual_drift - 0.5 * etf.annual_vol**2) * dt \
        + etf.annual_vol * np.sqrt(dt) * shocks + jumps
    return etf.base_price * np.exp(np.cumsum(log_ret))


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


def all_price_bars() -> list[tuple[str, date, float]]:
    """(symbol, date, price) rows for seeding the PriceBar cache."""
    rows = []
    for e in ETFS:
        for d, p in zip(DATES, _PRICES[e.symbol]):
            rows.append((e.symbol, d, float(p)))
    return rows
