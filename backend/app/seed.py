"""Seed the database: ETF catalog, price-bar cache, demo user + portfolio.

Run with:  python -m app.seed
Demo credentials: demo@wealth.ir / demo1234
"""
from __future__ import annotations

from datetime import date

from sqlalchemy.orm import Session

from . import data
from .auth import hash_password
from .db import Base, SessionLocal, engine
from .models import ETF, Goal, Holding, PriceBar, User

DEMO_EMAIL = "demo@wealth.ir"
DEMO_PASSWORD = "demo1234"

DEMO_HOLDINGS = [
    ("AGAH", 1200, 14800),
    ("FIROZEH", 850, 21300),
    ("LOTUS", 640, 13950),
    ("YAGHOOT", 2100, 10120),
    ("KARA", 1500, 10980),
    ("NILOUFAR", 900, 12100),
    ("GOLD", 320, 58900),
    ("DARA1", 450, 24100),
]
DEMO_CASH = 18_500_000

DEMO_GOALS = [
    ("خانه اول", 2_500_000_000, 412_000_000, date(2029, 6, 1), 28_000_000, "متعادل", "#10b981"),
    ("صندوق بازنشستگی", 5_000_000_000, 1_180_000_000, date(2045, 1, 1), 35_000_000, "تهاجمی", "#6366f1"),
    ("ماشین", 900_000_000, 265_000_000, date(2027, 9, 1), 22_000_000, "محافظه‌کار", "#f59e0b"),
    ("سفر و سبک زندگی", 350_000_000, 96_000_000, date(2027, 3, 1), 12_000_000, "متعادل", "#ec4899"),
]


def seed(db: Session) -> None:
    # ETF catalog
    for e in data.ETFS:
        if not db.get(ETF, e.symbol):
            db.add(ETF(
                symbol=e.symbol, name=e.name, category=e.category, base_price=e.base_price,
                annual_drift=e.annual_drift, annual_vol=e.annual_vol, expense_ratio=e.expense_ratio,
                aum_bn=e.aum_bn, manager=e.manager, inception=e.inception, description=e.description,
            ))
    db.commit()

    # Price-bar cache (only if empty)
    if db.query(PriceBar).count() == 0:
        db.bulk_insert_mappings(PriceBar, [
            {"symbol": s, "bar_date": d, "price": p} for s, d, p in data.all_price_bars()
        ])
        db.commit()

    # Demo user
    user = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if user is None:
        user = User(email=DEMO_EMAIL, password_hash=hash_password(DEMO_PASSWORD),
                    name="کاربر دمو", risk_profile="متعادل", cash_toman=DEMO_CASH)
        db.add(user)
        db.commit()
        db.refresh(user)

        for symbol, units, avg_cost in DEMO_HOLDINGS:
            db.add(Holding(user_id=user.id, etf_symbol=symbol, units=units, avg_cost=avg_cost))
        for name, target, saved, deadline, monthly, profile, color in DEMO_GOALS:
            db.add(Goal(user_id=user.id, name=name, target=target, saved=saved, deadline=deadline,
                        monthly=monthly, risk_profile=profile, color=color))
        db.commit()
        print(f"Demo user created: {DEMO_EMAIL} / {DEMO_PASSWORD}")
    else:
        print(f"Demo user already exists: {DEMO_EMAIL}")


def main() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
    print("Seed complete.")


if __name__ == "__main__":
    main()
