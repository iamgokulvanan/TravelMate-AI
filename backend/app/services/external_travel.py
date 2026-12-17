import re
from urllib.parse import quote, quote_plus
import httpx

from app.config import settings
from app.schemas import LiveAttraction, LiveMapData, LiveWeatherData

_WMO_CODES = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    80: "Rain showers",
    81: "Moderate showers",
    82: "Violent showers",
    95: "Thunderstorm",
}

_USER_AGENT = "TravelMateAI/1.0 (contact@travelmate.ai)"

_NOISE_WORDS = {
    "plan",
    "a",
    "an",
    "the",
    "trip",
    "travel",
    "itinerary",
    "budget",
    "and",
    "for",
    "with",
    "my",
    "family",
    "friends",
    "solo",
    "honeymoon",
    "weekend",
    "vacation",
    "holiday",
    "tour",
    "guide",
    "details",
    "places",
    "attractions",
    "sightseeing",
    "under",
    "below",
    "around",
    "about",
    "day",
    "days",
    "night",
    "nights",
    "people",
    "person",
    "persons",
    "travelers",
    "i",
    "want",
    "to",
    "visit",
    "go",
    "explore",
    "suggest",
    "international",
    "me",
    "show",
    "please",
    "give",
}


def extract_location_query(text: str) -> str:
    """Extract a clean destination/place query from natural-language travel prompts."""
    raw = text.strip()
    if not raw:
        return ""

    # Explicit pattern: "near <Place>" or "to/visit/in/explore <Place>"
    near_match = re.search(
        r"\bnear\s+([A-Za-z][A-Za-z\s]{1,30}?)(?=\s+(?:for|with|under|budget|in|on|plan|and|trip)\b|[,.!?]|$)",
        raw,
        flags=re.IGNORECASE,
    )
    if near_match:
        return near_match.group(1).strip()

    to_match = re.search(
        r"\b(?:to|visit|explore)\s+([A-Za-z][A-Za-z\s]{1,30}?)(?=\s+(?:from|for|with|under|budget|in|on|plan|and|trip|tour)\b|[,.!?]|$)",
        raw,
        flags=re.IGNORECASE,
    )
    if to_match:
        candidate = to_match.group(1).strip()
        if candidate.lower() not in _NOISE_WORDS:
            return candidate

    # Fallback: strip currency/numbers and common travel filler words ("Delhi plan and budget" -> "Delhi")
    cleaned = re.sub(r"(?:₹|rs\.?|inr|\$|€)\s*[\d,]+", " ", raw, flags=re.IGNORECASE)
    cleaned = re.sub(r"\bfrom\s+[A-Za-z]+", " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\b\d+\s*-?\s*(?:day|days|night|nights|people|persons|friends|travelers)\b", " ", cleaned, flags=re.IGNORECASE)
    tokens = [t for t in re.split(r"[\s,.;:!?/]+", cleaned) if t and t.lower() not in _NOISE_WORDS and not t.isdigit()]
    if tokens:
        return " ".join(tokens[:3])
    return raw


async def _fetch_wikipedia_summary(client: httpx.AsyncClient, query: str) -> tuple[str | None, str | None]:
    """Fetch a factual place overview and thumbnail image from Wikipedia REST API."""
    clean = query.strip().split(",")[0].strip()
    if not clean:
        return None, None
    try:
        res = await client.get(
            f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(clean.replace(' ', '_'))}",
            headers={"User-Agent": _USER_AGENT},
            follow_redirects=True,
        )
        if res.status_code != 200:
            return None, None
        data = res.json()
        if data.get("type") == "disambiguation":
            return None, None
        extract = data.get("extract")
        thumb = data.get("thumbnail", {}).get("source") or data.get("originalimage", {}).get("source")
        return extract, thumb
    except (httpx.HTTPError, ValueError):
        return None, None


async def _fetch_wikipedia_attractions(
    client: httpx.AsyncClient,
    lat: float,
    lng: float,
    limit: int = 8,
) -> list[LiveAttraction]:
    """Fetch real nearby landmarks/places around coordinates using Wikipedia Geosearch."""
    try:
        res = await client.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "query",
                "list": "geosearch",
                "gscoord": f"{lat}|{lng}",
                "gsradius": 10000,
                "gslimit": limit,
                "format": "json",
            },
            headers={"User-Agent": _USER_AGENT},
        )
        if res.status_code != 200:
            return []
        items = res.json().get("query", {}).get("geosearch", [])
        return [
            LiveAttraction(
                name=str(item["title"]),
                address=f"{round(float(item.get('dist', 0)) / 1000, 1)} km from center",
                lat=float(item["lat"]),
                lng=float(item["lon"]),
            )
            for item in items
            if "title" in item and "lat" in item and "lon" in item
        ]
    except (httpx.HTTPError, ValueError, KeyError):
        return []


class MapsService:
    """Integrates Google Maps APIs when configured, with Nominatim + Wikipedia live fallback."""

    def __init__(self, api_key: str | None = None) -> None:
        self._api_key = (api_key if api_key is not None else settings.google_maps_api_key) or ""

    @property
    def is_configured(self) -> bool:
        return bool(self._api_key.strip())

    async def fetch_destination_map(
        self,
        destination: str,
        origin: str | None = None,
    ) -> LiveMapData | None:
        """Fetch real destination coordinates, address, attractions, and optional route."""
        clean_dest = extract_location_query(destination)
        if not clean_dest:
            return None

        maps_url = (
            f"https://www.google.com/maps/dir/?api=1&origin={quote_plus(origin)}&destination={quote_plus(clean_dest)}"
            if origin and origin.strip()
            else f"https://www.google.com/maps/search/?api=1&query={quote_plus(clean_dest)}"
        )

        async with httpx.AsyncClient(timeout=8.0) as client:
            summary, image_url = await _fetch_wikipedia_summary(client, clean_dest)

            # 1. Google Maps API path when GOOGLE_MAPS_API_KEY is configured
            if self.is_configured:
                key = self._api_key.strip()
                try:
                    geo_res = await client.get(
                        "https://maps.googleapis.com/maps/api/geocode/json",
                        params={"address": clean_dest, "key": key},
                    )
                    geo_data = geo_res.json()
                    if geo_data.get("status") == "OK" and geo_data.get("results"):
                        top = geo_data["results"][0]
                        loc = top["geometry"]["location"]
                        lat = float(loc["lat"])
                        lng = float(loc["lng"])
                        formatted_address = top.get("formatted_address", clean_dest)

                        attractions: list[LiveAttraction] = []
                        places_res = await client.get(
                            "https://maps.googleapis.com/maps/api/place/textsearch/json",
                            params={"query": f"top tourist attractions in {clean_dest}", "key": key},
                        )
                        places_data = places_res.json()
                        if places_data.get("status") == "OK":
                            for item in places_data.get("results", [])[:8]:
                                p_loc = item.get("geometry", {}).get("location")
                                if not p_loc:
                                    continue
                                attractions.append(
                                    LiveAttraction(
                                        name=item.get("name", "Attraction"),
                                        address=item.get("formatted_address"),
                                        lat=float(p_loc["lat"]),
                                        lng=float(p_loc["lng"]),
                                    )
                                )

                        distance_text: str | None = None
                        duration_text: str | None = None
                        if origin and origin.strip():
                            dir_res = await client.get(
                                "https://maps.googleapis.com/maps/api/directions/json",
                                params={"origin": origin, "destination": clean_dest, "key": key},
                            )
                            dir_data = dir_res.json()
                            if dir_data.get("status") == "OK" and dir_data.get("routes"):
                                legs = dir_data["routes"][0].get("legs", [])
                                if legs:
                                    distance_text = legs[0].get("distance", {}).get("text")
                                    duration_text = legs[0].get("duration", {}).get("text")

                        return LiveMapData(
                            provider="google_maps",
                            destination_name=clean_dest.title(),
                            formatted_address=formatted_address,
                            lat=lat,
                            lng=lng,
                            summary=summary,
                            image_url=image_url,
                            attractions=attractions,
                            route_distance_text=distance_text,
                            route_duration_text=duration_text,
                            google_maps_url=maps_url,
                        )
                except httpx.HTTPError:
                    pass

            # 2. Real OpenStreetMap Nominatim + Wikipedia Geosearch fallback
            try:
                nom_res = await client.get(
                    "https://nominatim.openstreetmap.org/search",
                    params={"q": clean_dest, "format": "jsonv2", "limit": 1},
                    headers={"User-Agent": _USER_AGENT},
                )
                if nom_res.status_code == 200:
                    nom_list = nom_res.json()
                    if isinstance(nom_list, list) and nom_list:
                        top = nom_list[0]
                        lat = float(top["lat"])
                        lng = float(top["lon"])
                        attractions = await _fetch_wikipedia_attractions(client, lat, lng, limit=9)
                        display_name = str(top.get("display_name", clean_dest))
                        short_name = str(top.get("name") or clean_dest).strip()
                        return LiveMapData(
                            provider="openstreetmap",
                            destination_name=short_name,
                            formatted_address=display_name,
                            lat=lat,
                            lng=lng,
                            summary=summary,
                            image_url=image_url,
                            attractions=attractions,
                            route_distance_text=None,
                            route_duration_text=None,
                            google_maps_url=maps_url,
                        )
            except (httpx.HTTPError, ValueError, KeyError):
                return None

        return None


class WeatherService:
    """Integrates OpenWeather API when configured, with Open-Meteo real weather fallback."""

    def __init__(self, api_key: str | None = None) -> None:
        self._api_key = (api_key if api_key is not None else settings.openweather_api_key) or ""

    @property
    def is_configured(self) -> bool:
        return bool(self._api_key.strip())

    async def fetch_weather(
        self,
        destination: str,
        lat: float | None = None,
        lng: float | None = None,
    ) -> LiveWeatherData | None:
        """Fetch live weather observation from OpenWeather or Open-Meteo."""
        clean_dest = extract_location_query(destination)
        if not clean_dest:
            return None

        async with httpx.AsyncClient(timeout=8.0) as client:
            if self.is_configured:
                params: dict[str, str | float] = {
                    "appid": self._api_key.strip(),
                    "units": "metric",
                }
                if lat is not None and lng is not None:
                    params["lat"] = lat
                    params["lon"] = lng
                else:
                    params["q"] = clean_dest

                try:
                    res = await client.get(
                        "https://api.openweathermap.org/data/2.5/weather",
                        params=params,
                    )
                    if res.status_code == 200:
                        data = res.json()
                        main = data.get("main", {})
                        weather_list = data.get("weather", [])
                        wind = data.get("wind", {})
                        return LiveWeatherData(
                            provider="openweather",
                            location=data.get("name", clean_dest),
                            temperature_c=round(float(main.get("temp", 0.0)), 1),
                            feels_like_c=round(float(main.get("feels_like", 0.0)), 1),
                            condition=weather_list[0].get("description", "Clear").title()
                            if weather_list
                            else "Unavailable",
                            humidity=int(main.get("humidity", 0)),
                            wind_kph=round(float(wind.get("speed", 0.0)) * 3.6, 1),
                        )
                except (httpx.HTTPError, ValueError, KeyError):
                    pass

            if lat is not None and lng is not None:
                try:
                    om_res = await client.get(
                        "https://api.open-meteo.com/v1/forecast",
                        params={
                            "latitude": lat,
                            "longitude": lng,
                            "current": "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code",
                        },
                    )
                    if om_res.status_code == 200:
                        cur = om_res.json().get("current", {})
                        if "temperature_2m" in cur:
                            code = int(cur.get("weather_code", 0))
                            return LiveWeatherData(
                                provider="open_meteo",
                                location=clean_dest,
                                temperature_c=round(float(cur["temperature_2m"]), 1),
                                feels_like_c=round(
                                    float(cur.get("apparent_temperature", cur["temperature_2m"])), 1
                                ),
                                condition=_WMO_CODES.get(code, "Clear"),
                                humidity=int(cur.get("relative_humidity_2m", 0)),
                                wind_kph=round(float(cur.get("wind_speed_10m", 0.0)), 1),
                            )
                except (httpx.HTTPError, ValueError, KeyError):
                    return None

        return None
