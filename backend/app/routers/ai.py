from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import ai, data

router = APIRouter(prefix="/api/ai", tags=["ai"])


class ChatRequest(BaseModel):
    messages: list[dict]


@router.post("/chat")
def chat(req: ChatRequest):
    return ai.chat(req.messages)


@router.get("/analyze/{symbol}")
def analyze(symbol: str):
    sym = symbol.upper()
    if sym not in data.ETF_BY_SYMBOL:
        raise HTTPException(404, "صندوق یافت نشد")
    return ai.analyze_etf(sym)


@router.get("/status")
def status():
    return {"llm_enabled": ai._llm_available(), "mode": "llm" if ai._llm_available() else "rule-engine"}
