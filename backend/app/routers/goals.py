from fastapi import APIRouter
from pydantic import BaseModel

from .. import data

router = APIRouter(prefix="/api/goals", tags=["goals"])


@router.get("")
def list_goals():
    return {"goals": [data.goal_progress(g) for g in data.GOALS]}


class GoalIn(BaseModel):
    name: str
    target: float
    saved: float = 0
    deadline: str
    monthly: float = 0
    risk_profile: str = "متعادل"
    color: str = "#10b981"


@router.post("")
def create_goal(g: GoalIn):
    goal = data.Goal(
        id=f"g{len(data.GOALS) + 1}", name=g.name, target=g.target, saved=g.saved,
        deadline=g.deadline, monthly=g.monthly, risk_profile=g.risk_profile, color=g.color,
    )
    data.GOALS.append(goal)
    return data.goal_progress(goal)
