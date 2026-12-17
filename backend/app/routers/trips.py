from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Trip, User
from app.schemas import TripCreate, TripResponse, TripStatusUpdate

router = APIRouter(prefix="/trips", tags=["Trips"])


@router.get("/", response_model=list[TripResponse], status_code=status.HTTP_200_OK)
def list_trips(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Trip]:
    """Return all trips owned by the authenticated user."""
    return list(db.scalars(select(Trip).where(Trip.user_id == current_user.id)))


@router.post("/create", response_model=TripResponse, status_code=status.HTTP_201_CREATED)
def create_trip(
    payload: TripCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Trip:
    """Create a new trip for the authenticated user."""
    trip = Trip(user_id=current_user.id, **payload.model_dump())
    db.add(trip)
    db.commit()
    db.refresh(trip)
    return trip


@router.patch("/{trip_id}/status", response_model=TripResponse, status_code=status.HTTP_200_OK)
def update_trip_status(
    trip_id: str,
    payload: TripStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Trip:
    """Update a trip's status ('upcoming' or 'completed')."""
    trip = db.scalar(select(Trip).where(Trip.id == trip_id, Trip.user_id == current_user.id))
    if not trip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found")
    trip.status = payload.status
    db.commit()
    db.refresh(trip)
    return trip


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trip(
    trip_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a trip owned by the authenticated user."""
    trip = db.scalar(select(Trip).where(Trip.id == trip_id, Trip.user_id == current_user.id))
    if not trip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found")
    db.delete(trip)
    db.commit()
