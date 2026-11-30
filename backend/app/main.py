"""Wealth Management API — FastAPI backend.

Combines Aladdin-style risk analytics, Betterment-style goal planning and
Trading-Agents-style multi-agent AI research for ETF portfolio management.
Multi-user with JWT auth and PostgreSQL persistence.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers import ai, analytics, auth, goals, market, portfolio

app = FastAPI(
    title="ثروت‌نگار — Wealth Management API",
    description="پلتفرم مدیریت ثروت و دستیار هوش مصنوعی پورتفولیو (صندوق‌های بورسی)",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(market.router)
app.include_router(portfolio.router)
app.include_router(analytics.router)
app.include_router(goals.router)
app.include_router(ai.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "wealth-management-api", "version": "2.0.0"}


@app.get("/")
def root():
    return {"name": "ثروت‌نگار", "docs": "/docs", "health": "/api/health"}
