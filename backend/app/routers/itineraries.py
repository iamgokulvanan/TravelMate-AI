import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import ItineraryRecord, User
from app.schemas import ItineraryRecordResponse, ItinerarySaveRequest, SavedDaySchema

router = APIRouter(prefix="/itineraries", tags=["Itineraries"])


def _serialize_itinerary(rec: ItineraryRecord) -> ItineraryRecordResponse:
    days = [SavedDaySchema.model_validate(d) for d in json.loads(rec.days_json)]
    return ItineraryRecordResponse(
        id=rec.id,
        destination=rec.destination,
        start_date=rec.start_date,
        days_count=rec.days_count,
        total_cost=rec.total_cost,
        days=days,
        created_at=rec.created_at.isoformat(),
    )


@router.get("/", response_model=list[ItineraryRecordResponse], status_code=status.HTTP_200_OK)
def list_itineraries(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ItineraryRecordResponse]:
    """List all saved itineraries owned by the authenticated user."""
    records = list(
        db.scalars(
            select(ItineraryRecord)
            .where(ItineraryRecord.user_id == current_user.id)
            .order_by(ItineraryRecord.created_at.desc())
        )
    )
    return [_serialize_itinerary(r) for r in records]


@router.post("/", response_model=ItineraryRecordResponse, status_code=status.HTTP_201_CREATED)
def save_itinerary(
    payload: ItinerarySaveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ItineraryRecordResponse:
    """Save a day-wise itinerary in the database."""
    total_cost = sum(act.cost for day in payload.days for act in day.activities)
    rec = ItineraryRecord(
        user_id=current_user.id,
        destination=payload.destination.strip(),
        start_date=payload.start_date,
        days_count=len(payload.days),
        total_cost=total_cost,
        days_json=json.dumps([d.model_dump() for d in payload.days], ensure_ascii=False),
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _serialize_itinerary(rec)


@router.delete("/{itinerary_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_itinerary(
    itinerary_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a saved itinerary owned by the authenticated user."""
    rec = db.scalar(
        select(ItineraryRecord).where(
            ItineraryRecord.id == itinerary_id,
            ItineraryRecord.user_id == current_user.id,
        )
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary not found")
    db.delete(rec)
    db.commit()
