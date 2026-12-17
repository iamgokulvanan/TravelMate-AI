from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RegisterRequest(BaseModel):
    """Payload for creating a new user account."""

    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class LoginRequest(BaseModel):
    """Payload for authenticating an existing user."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=72)
    remember: bool = False

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class UserResponse(BaseModel):
    """Public user representation returned to the frontend."""

    id: str
    name: str
    email: EmailStr

    model_config = ConfigDict(from_attributes=True)


class TripCreate(BaseModel):
    """Payload for creating a trip."""

    destination: str = Field(..., min_length=1, max_length=200)
    start: str = Field(..., min_length=1, max_length=32)
    end: str = Field(..., min_length=1, max_length=32)
    travelers: int = Field(1, ge=1)
    budget: int = Field(0, ge=0)
    status: Literal["upcoming", "completed"] = "upcoming"


class TripStatusUpdate(BaseModel):
    """Payload for updating a trip's status."""

    status: Literal["upcoming", "completed"]


class TripResponse(BaseModel):
    """Trip representation returned to the frontend."""

    id: str
    destination: str
    start: str
    end: str
    travelers: int
    budget: int
    status: Literal["upcoming", "completed"]

    model_config = ConfigDict(from_attributes=True)


class ExtractedTravelPreferences(BaseModel):
    """Structured preferences extracted from natural-language user instructions."""

    origin: str | None = None
    destination: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    duration_days: int | None = None
    travelers: int | None = None
    travel_type: str | None = None
    total_budget: float | None = None
    budget_per_person: float | None = None
    currency: str = "INR"
    transportation_preference: str | None = None
    accommodation_preference: str | None = None
    food_preference: str | None = None
    interests: list[str] = Field(default_factory=list)


class ItineraryActivity(BaseModel):
    """Single activity slot within a travel day."""

    time: Literal["Morning", "Afternoon", "Evening"] = "Morning"
    place: str = Field(..., min_length=1)
    description: str = Field(..., min_length=1)
    duration_hours: float = Field(2.0, ge=0.25, le=16.0)
    estimated_cost: float = Field(0.0, ge=0.0)
    travel_note: str | None = None


class ItineraryDay(BaseModel):
    """Single day schedule in a travel itinerary."""

    day: int = Field(..., ge=1, le=30)
    title: str = Field(..., min_length=1)
    activities: list[ItineraryActivity] = Field(default_factory=list)
    day_notes: str | None = None


class BudgetBreakdown(BaseModel):
    """Itemized estimated trip expenses and budget diagnostics."""

    transportation: float = Field(0.0, ge=0.0)
    accommodation: float = Field(0.0, ge=0.0)
    food: float = Field(0.0, ge=0.0)
    sightseeing: float = Field(0.0, ge=0.0)
    activities: float = Field(0.0, ge=0.0)
    miscellaneous: float = Field(0.0, ge=0.0)
    total_estimated_cost: float = Field(0.0, ge=0.0)
    per_person_cost: float = Field(0.0, ge=0.0)
    daily_average_cost: float = Field(0.0, ge=0.0)
    remaining_budget: float = 0.0
    is_over_budget: bool = False
    budget_alternatives: list[str] = Field(default_factory=list)
    pricing_note: str = "Estimated planning figures, not verified live fares or hotel rates."


class DestinationInsights(BaseModel):
    """Curated destination recommendations from the AI planner."""

    why_recommended: str = ""
    popular_attractions: list[str] = Field(default_factory=list)
    hidden_gems: list[str] = Field(default_factory=list)
    recommended_restaurants: list[str] = Field(default_factory=list)
    accommodation_areas: list[str] = Field(default_factory=list)
    transportation_options: list[str] = Field(default_factory=list)


class StructuredTravelPlan(BaseModel):
    """Validated JSON response returned by the Gemini travel planning service."""

    response_type: Literal["travel_plan", "clarification"] = "travel_plan"
    assistant_message: str = Field(..., min_length=1)
    follow_up_questions: list[str] = Field(default_factory=list)
    extracted_preferences: ExtractedTravelPreferences = Field(
        default_factory=ExtractedTravelPreferences
    )
    trip_title: str = "Custom Travel Plan"
    origin: str | None = None
    destination: str | None = None
    duration_days: int = Field(1, ge=1, le=30)
    travelers: int = Field(1, ge=1, le=50)
    travel_type: str | None = None
    estimated_budget: float = Field(0.0, ge=0.0)
    currency: str = "INR"
    itinerary: list[ItineraryDay] = Field(default_factory=list)
    budget_breakdown: BudgetBreakdown | None = None
    destination_insights: DestinationInsights | None = None
    travel_tips: list[str] = Field(default_factory=list)
    disclaimer: str = (
        "Illustrative itinerary and estimated pricing; not verified live availability or ticket rates."
    )


class LiveAttraction(BaseModel):
    """Verified attraction place retrieved from Google Maps Places API."""

    name: str
    address: str | None = None
    lat: float
    lng: float


class LiveMapData(BaseModel):
    """Real-time location & routing details retrieved from Maps/Geocoding APIs."""

    provider: Literal["google_maps", "openstreetmap"] = "google_maps"
    destination_name: str
    formatted_address: str
    lat: float
    lng: float
    summary: str | None = None
    image_url: str | None = None
    attractions: list[LiveAttraction] = Field(default_factory=list)
    route_distance_text: str | None = None
    route_duration_text: str | None = None
    google_maps_url: str


class LiveWeatherData(BaseModel):
    """Real-time weather observation retrieved from OpenWeather or Open-Meteo APIs."""

    provider: Literal["openweather", "open_meteo"] = "openweather"
    location: str
    temperature_c: float
    feels_like_c: float
    condition: str
    humidity: int
    wind_kph: float


class ChatTurn(BaseModel):
    """Single message turn in the conversation context."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    """Payload for dynamic AI travel planning chat."""

    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatTurn] = Field(default_factory=list)
    previous_interaction_id: str | None = None
    current_plan: dict[str, Any] | None = None


class ChatResponse(BaseModel):
    """Structured response returned by POST /chat/message."""

    status: Literal["live_ai", "live_location_planner"] = "live_ai"
    model: str
    interaction_id: str | None = None
    plan: StructuredTravelPlan
    live_map: LiveMapData | None = None
    live_weather: LiveWeatherData | None = None
    warnings: list[str] = Field(default_factory=list)


class ChatHistoryItem(BaseModel):
    """Persisted chat turn returned by GET /chat/history."""

    id: str
    role: Literal["user", "ai"]
    text: str
    interaction_id: str | None = None
    plan: StructuredTravelPlan | None = None
    live_map: LiveMapData | None = None
    live_weather: LiveWeatherData | None = None
    warnings: list[str] = Field(default_factory=list)
    created_at: str


class ExplorePlaceResponse(BaseModel):
    """Real-time place lookup details for any location searched on Explore or Chatbot."""

    query: str
    live_map: LiveMapData | None = None
    live_weather: LiveWeatherData | None = None
    google_maps_configured: bool
    weather_configured: bool


class ChatStatusResponse(BaseModel):
    """Public capability status without exposing any secret values."""

    ai_configured: bool
    maps_configured: bool
    weather_configured: bool
    model: str


class SavedActivitySchema(BaseModel):
    """Single saved activity in a user itinerary."""

    id: str
    name: str = Field(..., min_length=1, max_length=300)
    hours: float = Field(..., ge=0.25, le=24.0)
    cost: int = Field(0, ge=0)


class SavedDaySchema(BaseModel):
    """Single day in a saved itinerary."""

    day: int = Field(..., ge=1, le=30)
    date: str = Field(..., min_length=1, max_length=64)
    activities: list[SavedActivitySchema] = Field(default_factory=list)


class ItinerarySaveRequest(BaseModel):
    """Payload to save an itinerary in the database."""

    destination: str = Field(..., min_length=1, max_length=200)
    start_date: str = Field(..., min_length=1, max_length=32)
    days: list[SavedDaySchema] = Field(..., min_length=1)


class ItineraryRecordResponse(BaseModel):
    """Saved itinerary returned from the database."""

    id: str
    destination: str
    start_date: str
    days_count: int
    total_cost: int
    days: list[SavedDaySchema]
    created_at: str


class BudgetSaveRequest(BaseModel):
    """Payload to save a budget breakdown in the database."""

    destination: str = Field(..., min_length=1, max_length=200)
    travelers: int = Field(..., ge=1)
    days: int = Field(..., ge=1)
    budget_limit: int = Field(..., ge=0)
    transport: int = Field(0, ge=0)
    stay: int = Field(0, ge=0)
    food: int = Field(0, ge=0)
    activities: int = Field(0, ge=0)
    misc: int = Field(0, ge=0)


class BudgetRecordResponse(BaseModel):
    """Saved budget returned from the database."""

    id: str
    destination: str
    travelers: int
    days: int
    budget_limit: int
    transport: int
    stay: int
    food: int
    activities: int
    misc: int
    total_cost: int
    created_at: str


class DatabaseStatusResponse(BaseModel):
    """Database health and table count status."""

    connected: bool
    dialect: str
    persistent: bool = True
    note: str | None = None
    tables: dict[str, int]
