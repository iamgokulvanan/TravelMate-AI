import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models import ChatMessageRecord, User
from app.schemas import (
    ChatHistoryItem,
    ChatRequest,
    ChatResponse,
    ChatStatusResponse,
    LiveMapData,
    LiveWeatherData,
    StructuredTravelPlan,
)
from app.services.external_travel import MapsService, WeatherService
from app.services.travel_ai import (
    AIResponseError,
    GeminiTravelPlannerService,
    LiveLocationPlannerService,
)

router = APIRouter(prefix="/chat", tags=["Chat"])


def get_ai_service() -> GeminiTravelPlannerService:
    return GeminiTravelPlannerService()


def get_location_planner_service() -> LiveLocationPlannerService:
    return LiveLocationPlannerService()


def get_maps_service() -> MapsService:
    return MapsService()


def get_weather_service() -> WeatherService:
    return WeatherService()


@router.get("/status", response_model=ChatStatusResponse, status_code=status.HTTP_200_OK)
def chat_status(
    ai: GeminiTravelPlannerService = Depends(get_ai_service),
    maps: MapsService = Depends(get_maps_service),
    weather: WeatherService = Depends(get_weather_service),
) -> ChatStatusResponse:
    """Report configured external integrations without exposing API keys."""
    return ChatStatusResponse(
        ai_configured=ai.is_configured,
        maps_configured=maps.is_configured,
        weather_configured=weather.is_configured,
        model=settings.gemini_model if ai.is_configured else "live-location-planner",
    )


@router.get("/history", response_model=list[ChatHistoryItem], status_code=status.HTTP_200_OK)
def get_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ChatHistoryItem]:
    """Return persisted chat messages for the authenticated user."""
    records = list(
        db.scalars(
            select(ChatMessageRecord)
            .where(ChatMessageRecord.user_id == current_user.id)
            .order_by(ChatMessageRecord.created_at.asc())
        )
    )
    items: list[ChatHistoryItem] = []
    for rec in records:
        plan = None
        live_map = None
        live_weather = None
        warnings: list[str] = []
        if rec.payload_json:
            try:
                blob = json.loads(rec.payload_json)
                if blob.get("plan"):
                    plan = StructuredTravelPlan.model_validate(blob["plan"])
                if blob.get("live_map"):
                    live_map = LiveMapData.model_validate(blob["live_map"])
                if blob.get("live_weather"):
                    live_weather = LiveWeatherData.model_validate(blob["live_weather"])
                warnings = blob.get("warnings", [])
            except Exception:
                pass
        items.append(
            ChatHistoryItem(
                id=rec.id,
                role="user" if rec.role == "user" else "ai",
                text=rec.text,
                interaction_id=rec.interaction_id,
                plan=plan,
                live_map=live_map,
                live_weather=live_weather,
                warnings=warnings,
                created_at=rec.created_at.isoformat(),
            )
        )
    return items


@router.delete("/history", status_code=status.HTTP_200_OK)
def clear_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str | int]:
    """Delete all persisted chat messages for the authenticated user."""
    res = db.execute(delete(ChatMessageRecord).where(ChatMessageRecord.user_id == current_user.id))
    db.commit()
    return {"deleted": int(res.rowcount or 0), "message": "Chat history cleared"}


@router.post("/message", response_model=ChatResponse, status_code=status.HTTP_200_OK)
async def send_message(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    ai: GeminiTravelPlannerService = Depends(get_ai_service),
    location_planner: LiveLocationPlannerService = Depends(get_location_planner_service),
    maps: MapsService = Depends(get_maps_service),
    weather: WeatherService = Depends(get_weather_service),
) -> ChatResponse:
    """Generate or update a structured travel plan via Gemini AI or Live Location Planner."""
    warnings: list[str] = []

    if ai.is_configured:
        try:
            plan, interaction_id = ai.generate_plan(payload)
        except AIResponseError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc

        destination = plan.destination or plan.extracted_preferences.destination
        origin = plan.origin or plan.extracted_preferences.origin
        live_map = (
            await maps.fetch_destination_map(destination=destination, origin=origin)
            if destination
            else None
        )
        live_weather = (
            await weather.fetch_weather(
                destination=destination,
                lat=live_map.lat if live_map else None,
                lng=live_map.lng if live_map else None,
            )
            if destination
            else None
        )
        response_status = "live_ai"
        model_name = settings.gemini_model
    else:
        plan, live_map, live_weather = await location_planner.generate_plan(
            payload=payload,
            maps=maps,
            weather=weather,
        )
        interaction_id = None
        response_status = "live_location_planner"
        model_name = "live-location-planner"
        warnings.append(
            "GEMINI_API_KEY is not set in backend/.env; plan grounded using live Nominatim, Wikipedia, and Open-Meteo data."
        )

    response_payload = ChatResponse(
        status=response_status,  # type: ignore[arg-type]
        model=model_name,
        interaction_id=interaction_id,
        plan=plan,
        live_map=live_map,
        live_weather=live_weather,
        warnings=warnings,
    )

    user_rec = ChatMessageRecord(
        user_id=current_user.id,
        role="user",
        text=payload.message.strip(),
    )
    ai_rec = ChatMessageRecord(
        user_id=current_user.id,
        role="ai",
        text=plan.assistant_message,
        interaction_id=interaction_id,
        payload_json=json.dumps(
            {
                "plan": plan.model_dump(),
                "live_map": live_map.model_dump() if live_map else None,
                "live_weather": live_weather.model_dump() if live_weather else None,
                "warnings": warnings,
            },
            ensure_ascii=False,
        ),
    )
    db.add(user_rec)
    db.add(ai_rec)
    db.commit()

    return response_payload
