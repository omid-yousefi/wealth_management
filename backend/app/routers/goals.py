from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..ai import goal_progress
from ..auth import get_current_user
from ..db import get_db
from ..models import Goal, User

router = APIRouter(prefix="/api/goals", tags=["goals"])


@router.get("")
def list_goals(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    goals = db.query(Goal).filter(Goal.user_id == user.id).order_by(Goal.deadline).all()
    return {"goals": [goal_progress(g) for g in goals]}


class GoalIn(BaseModel):
    name: str
    target: float
    saved: float = 0
    deadline: str  # ISO date
    monthly: float = 0
    risk_profile: str = "متعادل"
    color: str = "#10b981"


@router.post("")
def create_goal(body: GoalIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    try:
        deadline = date.fromisoformat(body.deadline)
    except ValueError:
        raise HTTPException(400, "فرمت تاریخ مهلت نامعتبر است (YYYY-MM-DD)")
    goal = Goal(user_id=user.id, name=body.name, target=body.target, saved=body.saved,
                deadline=deadline, monthly=body.monthly, risk_profile=body.risk_profile, color=body.color)
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal_progress(goal)


@router.delete("/{goal_id}")
def delete_goal(goal_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    goal = db.query(Goal).filter(Goal.id == goal_id, Goal.user_id == user.id).first()
    if not goal:
        raise HTTPException(404, "هدف یافت نشد")
    db.delete(goal)
    db.commit()
    return {"message": "هدف حذف شد"}
