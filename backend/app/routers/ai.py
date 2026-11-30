from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import ai, data
from ..auth import get_current_user
from ..db import get_db
from ..models import ChatMessage, User

router = APIRouter(prefix="/api/ai", tags=["ai"])


class ChatRequest(BaseModel):
    messages: list[dict]


@router.post("/chat")
def chat(req: ChatRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    result = ai.chat(db, user, req.messages)
    # persist the exchange
    for m in req.messages[-1:]:
        db.add(ChatMessage(user_id=user.id, role=m.get("role", "user"), content=m.get("content", "")))
    db.add(ChatMessage(user_id=user.id, role="assistant", content=result["answer"]))
    db.commit()
    return result


@router.get("/history")
def history(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = (db.query(ChatMessage).filter(ChatMessage.user_id == user.id)
            .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc()).limit(100).all())
    rows = list(reversed(rows))
    return {"messages": [{"role": m.role, "content": m.content,
                          "created_at": m.created_at.isoformat() if m.created_at else None} for m in rows]}


@router.get("/analyze/{symbol}")
def analyze(symbol: str):
    sym = symbol.upper()
    if sym not in data.ETF_BY_SYMBOL:
        raise HTTPException(404, "صندوق یافت نشد")
    return ai.analyze_etf(sym)


@router.get("/status")
def status():
    return {"llm_enabled": ai._llm_available(), "mode": "llm" if ai._llm_available() else "rule-engine"}
