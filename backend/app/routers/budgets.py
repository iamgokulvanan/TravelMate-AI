from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import BudgetRecord, User
from app.schemas import BudgetRecordResponse, BudgetSaveRequest

router = APIRouter(prefix="/budgets", tags=["Budgets"])


def _serialize_budget(rec: BudgetRecord) -> BudgetRecordResponse:
    return BudgetRecordResponse(
        id=rec.id,
        destination=rec.destination,
        travelers=rec.travelers,
        days=rec.days,
        budget_limit=rec.budget_limit,
        transport=rec.transport,
        stay=rec.stay,
        food=rec.food,
        activities=rec.activities,
        misc=rec.misc,
        total_cost=rec.total_cost,
        created_at=rec.created_at.isoformat(),
    )


@router.get("/", response_model=list[BudgetRecordResponse], status_code=status.HTTP_200_OK)
def list_budgets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BudgetRecordResponse]:
    """List all saved budgets owned by the authenticated user."""
    records = list(
        db.scalars(
            select(BudgetRecord)
            .where(BudgetRecord.user_id == current_user.id)
            .order_by(BudgetRecord.created_at.desc())
        )
    )
    return [_serialize_budget(r) for r in records]


@router.post("/", response_model=BudgetRecordResponse, status_code=status.HTTP_201_CREATED)
def save_budget(
    payload: BudgetSaveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BudgetRecordResponse:
    """Persist a budget breakdown record in the database."""
    total_cost = payload.transport + payload.stay + payload.food + payload.activities + payload.misc
    rec = BudgetRecord(
        user_id=current_user.id,
        destination=payload.destination.strip(),
        travelers=payload.travelers,
        days=payload.days,
        budget_limit=payload.budget_limit,
        transport=payload.transport,
        stay=payload.stay,
        food=payload.food,
        activities=payload.activities,
        misc=payload.misc,
        total_cost=total_cost,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _serialize_budget(rec)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget(
    budget_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a saved budget owned by the authenticated user."""
    rec = db.scalar(
        select(BudgetRecord).where(
            BudgetRecord.id == budget_id,
            BudgetRecord.user_id == current_user.id,
        )
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found")
    db.delete(rec)
    db.commit()
