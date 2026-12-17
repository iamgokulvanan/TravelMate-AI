from fastapi import APIRouter, Depends, Query, status

from app.schemas import ExplorePlaceResponse
from app.services.external_travel import MapsService, WeatherService

router = APIRouter(prefix="/explore", tags=["Explore"])


def get_maps_service() -> MapsService:
    return MapsService()


def get_weather_service() -> WeatherService:
    return WeatherService()


@router.get("/place", response_model=ExplorePlaceResponse, status_code=status.HTTP_200_OK)
async def lookup_place(
    q: str = Query(..., min_length=1, max_length=200),
    origin: str | None = Query(None, max_length=200),
    maps: MapsService = Depends(get_maps_service),
    weather: WeatherService = Depends(get_weather_service),
) -> ExplorePlaceResponse:
    """Resolve exact location details, coordinates, attractions, and weather for any query."""
    live_map = await maps.fetch_destination_map(destination=q, origin=origin)
    live_weather = await weather.fetch_weather(
        destination=q,
        lat=live_map.lat if live_map else None,
        lng=live_map.lng if live_map else None,
    )
    return ExplorePlaceResponse(
        query=q.strip(),
        live_map=live_map,
        live_weather=live_weather,
        google_maps_configured=maps.is_configured,
        weather_configured=weather.is_configured,
    )
