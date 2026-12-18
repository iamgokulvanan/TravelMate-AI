import json
import re
from typing import Any
from pydantic import ValidationError

from app.config import settings
from app.schemas import (
    BudgetBreakdown,
    ChatRequest,
    DestinationInsights,
    ExtractedTravelPreferences,
    ItineraryActivity,
    ItineraryDay,
    LiveMapData,
    LiveWeatherData,
    StructuredTravelPlan,
)
from app.services.external_travel import MapsService, WeatherService, extract_location_query


class AIConfigurationError(RuntimeError):
    """Raised when the Gemini API key is not configured."""


class AIResponseError(RuntimeError):
    """Raised when Gemini fails or returns invalid structured JSON."""


SYSTEM_INSTRUCTION = """You are TravelMate AI, an expert conversational travel architect.
Your job is to extract structured travel requirements from natural-language user messages and generate realistic, geographically organized, personalized travel plans for ANY Indian or international destination.

Rules:
1. Extract: origin, destination, start_date, end_date, duration_days, travelers, travel_type, total_budget, budget_per_person, currency (default INR unless user specifies another), transportation_preference, accommodation_preference, food_preference, and interests.
2. Context & follow-ups: Preserve existing preferences and itinerary details from `current_plan` and conversation `history`. Only modify what the user asks to change (e.g., budget, duration, destination, travel style, adding sightseeing).
3. Clarifications: Only set response_type="clarification" when no destination or trip idea can be inferred at all. If the user provides a destination (even without origin or dates), generate response_type="travel_plan" immediately with sensible assumptions and at most 1-2 optional follow-up questions.
4. Realistic scheduling: Group nearby sights together per day using Morning, Afternoon, and Evening time slots. Respect realistic travel times and durations. Never create impossible schedules.
5. Honest estimates: Label all costs as estimated planning figures. Never claim confirmed ticket prices, live hotel availability, or fabricated real-time weather/coordinates.
6. Budget awareness: Keep total estimated cost aligned with the user's budget when provided. If the requested trip realistically exceeds the stated budget, explain clearly and provide concrete `budget_alternatives`.
7. Output MUST strictly match the provided JSON schema."""


def _reconcile_budget(plan: StructuredTravelPlan) -> StructuredTravelPlan:
    """Ensure budget math is arithmetically consistent with travelers, duration, and target budget."""
    if not plan.budget_breakdown:
        return plan

    b: BudgetBreakdown = plan.budget_breakdown
    itemized_total = round(
        b.transportation
        + b.accommodation
        + b.food
        + b.sightseeing
        + b.activities
        + b.miscellaneous,
        2,
    )
    total = itemized_total if itemized_total > 0 else round(plan.estimated_budget, 2)
    travelers = max(1, plan.travelers)
    days = max(1, plan.duration_days)

    target_budget = (
        plan.extracted_preferences.total_budget
        or (
            plan.extracted_preferences.budget_per_person * travelers
            if plan.extracted_preferences.budget_per_person
            else None
        )
        or plan.estimated_budget
    )

    b.total_estimated_cost = total
    b.per_person_cost = round(total / travelers, 2)
    b.daily_average_cost = round(total / days, 2)
    b.remaining_budget = round((target_budget or total) - total, 2)
    b.is_over_budget = bool(target_budget and total > target_budget)
    if plan.estimated_budget <= 0:
        plan.estimated_budget = total
    return plan


def _build_prompt(payload: ChatRequest) -> str:
    """Build a structured context prompt preserving prior turns and active plan."""
    sections: list[str] = []
    if payload.history:
        history_lines = [f"{turn.role.upper()}: {turn.content}" for turn in payload.history[-10:]]
        sections.append("CONVERSATION HISTORY:\n" + "\n".join(history_lines))

    if payload.current_plan:
        sections.append(
            "CURRENT ACTIVE TRAVEL PLAN JSON (preserve unchanged fields when modifying):\n"
            + json.dumps(payload.current_plan, ensure_ascii=False)
        )

    sections.append(f"LATEST USER INSTRUCTION:\n{payload.message}")
    return "\n\n".join(sections)


class GeminiTravelPlannerService:
    """Dedicated service integrating Google Gemini Interactions API with structured JSON validation."""

    def __init__(self, api_key: str | None = None, model: str | None = None) -> None:
        self._api_key = (api_key if api_key is not None else settings.gemini_api_key) or ""
        self._model = model or settings.gemini_model

    @property
    def is_configured(self) -> bool:
        return bool(self._api_key.strip())

    def generate_plan(self, payload: ChatRequest) -> tuple[StructuredTravelPlan, str | None]:
        """Generate and validate a StructuredTravelPlan from Gemini."""
        if not self.is_configured:
            raise AIConfigurationError(
                "GEMINI_API_KEY is not configured on the backend. Add it to backend/.env to enable live AI planning."
            )

        from google import genai

        client = genai.Client(api_key=self._api_key.strip())
        prompt = _build_prompt(payload)
        schema = StructuredTravelPlan.model_json_schema()

        create_kwargs: dict[str, Any] = {
            "model": self._model,
            "input": prompt,
            "system_instruction": SYSTEM_INSTRUCTION,
            "response_format": {
                "type": "text",
                "mime_type": "application/json",
                "schema": schema,
            },
        }
        if payload.previous_interaction_id:
            create_kwargs["previous_interaction_id"] = payload.previous_interaction_id

        try:
            interaction = client.interactions.create(**create_kwargs)
        except Exception as exc:
            if payload.previous_interaction_id:
                create_kwargs.pop("previous_interaction_id", None)
                try:
                    interaction = client.interactions.create(**create_kwargs)
                except Exception as retry_exc:
                    raise AIResponseError(f"Gemini API request failed: {retry_exc}") from retry_exc
            else:
                raise AIResponseError(f"Gemini API request failed: {exc}") from exc

        raw_text = (interaction.output_text or "").strip()
        if not raw_text:
            raise AIResponseError("Gemini returned an empty response.")

        try:
            plan = StructuredTravelPlan.model_validate_json(raw_text)
        except ValidationError as exc:
            raise AIResponseError(f"Gemini returned invalid structured JSON: {exc}") from exc

        return _reconcile_budget(plan), getattr(interaction, "id", None)


class LiveLocationPlannerService:
    """Data-driven travel planner powered by live Geocoding, Wikipedia Geosearch, Maps, and Weather APIs."""

    @staticmethod
    def _extract_days(text: str, fallback: int) -> int:
        match = re.search(r"(\d+)\s*-?\s*(?:day|days|night|nights)\b", text, flags=re.IGNORECASE)
        if match:
            return min(14, max(1, int(match.group(1))))
        if re.search(r"\bweekend\b", text, flags=re.IGNORECASE):
            return 2
        return fallback

    @staticmethod
    def _extract_budget(text: str, fallback: float | None) -> float | None:
        match = re.search(
            r"(?:₹|rs\.?|inr|budget(?:\s+to|\s+of)?|under)\s*([\d,]+)",
            text,
            flags=re.IGNORECASE,
        )
        if match:
            val = float(match.group(1).replace(",", ""))
            if val > 0:
                return val
        return fallback

    @staticmethod
    def _extract_travelers(text: str, fallback_count: int, fallback_type: str) -> tuple[int, str]:
        if re.search(r"\bsolo\b", text, flags=re.IGNORECASE):
            return 1, "Solo"
        if re.search(r"\bhoneymoon\b", text, flags=re.IGNORECASE):
            return 2, "Honeymoon"
        if re.search(r"\bfamily\b", text, flags=re.IGNORECASE):
            num = re.search(r"(\d+)\s*(?:people|persons|members|travelers|adults)", text, flags=re.IGNORECASE)
            return (int(num.group(1)) if num else max(3, fallback_count)), "Family"
        if re.search(r"\bfriends?\b", text, flags=re.IGNORECASE):
            num = re.search(r"(\d+)\s*friends?", text, flags=re.IGNORECASE)
            return (int(num.group(1)) if num else max(3, fallback_count)), "Friends"
        people = re.search(r"(\d+)\s*(?:people|persons|travelers|adults|pax)", text, flags=re.IGNORECASE)
        if people:
            return max(1, int(people.group(1))), fallback_type
        return fallback_count, fallback_type

    @staticmethod
    def _extract_origin(text: str, fallback: str | None) -> str | None:
        match = re.search(
            r"\bfrom\s+([A-Za-z][A-Za-z\s]{1,25}?)(?=\s+(?:to|for|with|under|budget|in|on)\b|[,.!?]|$)",
            text,
            flags=re.IGNORECASE,
        )
        return match.group(1).strip() if match else fallback

    async def generate_plan(
        self,
        payload: ChatRequest,
        maps: MapsService,
        weather: WeatherService,
    ) -> tuple[StructuredTravelPlan, LiveMapData | None, LiveWeatherData | None]:
        """Build a live location-grounded travel plan from real geocoding, attractions, and weather."""
        prev = payload.current_plan or {}
        prev_dest = prev.get("destination") if isinstance(prev, dict) else None
        prev_origin = prev.get("origin") if isinstance(prev, dict) else None
        prev_days = int(prev.get("duration_days") or 3) if isinstance(prev, dict) else 3
        prev_travelers = int(prev.get("travelers") or 2) if isinstance(prev, dict) else 2
        prev_type = str(prev.get("travel_type") or "Leisure") if isinstance(prev, dict) else "Leisure"
        prev_budget_raw = (
            prev.get("extracted_preferences", {}).get("total_budget")
            if isinstance(prev, dict) and isinstance(prev.get("extracted_preferences"), dict)
            else prev.get("estimated_budget")
            if isinstance(prev, dict)
            else None
        )
        prev_budget = float(prev_budget_raw) if prev_budget_raw else None

        candidate = extract_location_query(payload.message)
        dest_query = candidate if candidate else (prev_dest or "")
        origin = self._extract_origin(payload.message, prev_origin)
        days = self._extract_days(payload.message, prev_days)
        travelers, travel_type = self._extract_travelers(payload.message, prev_travelers, prev_type)
        requested_budget = self._extract_budget(payload.message, prev_budget)

        if not dest_query:
            clarification = StructuredTravelPlan(
                response_type="clarification",
                assistant_message="Tell me which city, hill station, or country you want to visit, and I will pull its exact location details, live weather, landmarks, and budget plan.",
                follow_up_questions=[
                    "Plan a 3-day trip to Delhi with budget",
                    "Plan a 3-day trip to Ooty from Coimbatore under ₹5,000",
                    "I want to visit Kerala with my family for 5 days",
                ],
                extracted_preferences=ExtractedTravelPreferences(
                    origin=origin,
                    duration_days=days,
                    travelers=travelers,
                    travel_type=travel_type,
                    currency="INR",
                ),
                trip_title="Choose a Destination",
                origin=origin,
                destination=None,
                duration_days=days,
                travelers=travelers,
                travel_type=travel_type,
                estimated_budget=0.0,
            )
            return clarification, None, None

        live_map = await maps.fetch_destination_map(destination=dest_query, origin=origin)
        if not live_map and prev_dest and dest_query != prev_dest:
            # Follow-up modification like "Change my budget to ₹8,000" -> keep previous destination
            dest_query = str(prev_dest)
            live_map = await maps.fetch_destination_map(destination=dest_query, origin=origin)

        live_weather = await weather.fetch_weather(
            destination=dest_query,
            lat=live_map.lat if live_map else None,
            lng=live_map.lng if live_map else None,
        )

        resolved_name = live_map.destination_name if live_map else dest_query.title()
        target_budget = requested_budget if requested_budget else float(days * travelers * 3500)

        attractions = live_map.attractions if live_map else []
        slots: list[str] = ["Morning", "Afternoon", "Evening"]
        extra_spots = bool(re.search(r"more sightseeing|extra|add places", payload.message, flags=re.IGNORECASE))

        itinerary: list[ItineraryDay] = []
        attr_index = 0
        for day_num in range(1, days + 1):
            day_activities: list[ItineraryActivity] = []
            slots_for_day = 4 if extra_spots else 3
            for s_idx in range(slots_for_day):
                slot_name = slots[s_idx % 3]
                if attr_index < len(attractions):
                    spot = attractions[attr_index]
                    attr_index += 1
                    place_name = spot.name
                    desc = f"Explore {spot.name} ({spot.address or resolved_name})."
                else:
                    place_name = f"{resolved_name} {slot_name} District & Local Highlights"
                    desc = f"Sightseeing, local cuisine, and cultural walk in {resolved_name}."

                day_activities.append(
                    ItineraryActivity(
                        time=slot_name,  # type: ignore[arg-type]
                        place=place_name,
                        description=desc,
                        duration_hours=2.5,
                        estimated_cost=round((target_budget / days) * 0.12, 2),
                        travel_note=live_map.route_distance_text if day_num == 1 and s_idx == 0 and live_map else None,
                    )
                )

            itinerary.append(
                ItineraryDay(
                    day=day_num,
                    title=f"Day {day_num} · {resolved_name} Exploration",
                    activities=day_activities,
                    day_notes=f"Depart from {origin}" if day_num == 1 and origin else None,
                )
            )

        transportation = round(target_budget * 0.28, 2)
        accommodation = round(target_budget * 0.34, 2)
        food = round(target_budget * 0.18, 2)
        sightseeing = round(target_budget * 0.10, 2)
        activities_cost = round(target_budget * 0.06, 2)
        misc = round(max(0.0, target_budget - (transportation + accommodation + food + sightseeing + activities_cost)), 2)

        popular = [a.name for a in attractions[:5]] or [f"{resolved_name} Central Landmarks"]
        hidden = [a.name for a in attractions[5:8]]

        plan = StructuredTravelPlan(
            response_type="travel_plan",
            assistant_message=(
                f"Here is your {days}-day {resolved_name} plan and budget breakdown"
                + (f" for {travelers} travelers" if travelers > 1 else " (solo)")
                + f" with live location details."
            ),
            follow_up_questions=[
                "Change my budget to ₹12,000",
                f"Extend {resolved_name} trip to {min(14, days + 2)} days",
                "Make it a family trip",
            ],
            extracted_preferences=ExtractedTravelPreferences(
                origin=origin,
                destination=resolved_name,
                duration_days=days,
                travelers=travelers,
                travel_type=travel_type,
                total_budget=target_budget,
                budget_per_person=round(target_budget / travelers, 2),
                currency="INR",
            ),
            trip_title=f"{days}-Day {resolved_name} {travel_type} Trip",
            origin=origin,
            destination=resolved_name,
            duration_days=days,
            travelers=travelers,
            travel_type=travel_type,
            estimated_budget=target_budget,
            currency="INR",
            itinerary=itinerary,
            budget_breakdown=BudgetBreakdown(
                transportation=transportation,
                accommodation=accommodation,
                food=food,
                sightseeing=sightseeing,
                activities=activities_cost,
                miscellaneous=misc,
                pricing_note="Estimated planning figures; add GEMINI_API_KEY in backend/.env for full Gemini AI synthesis.",
            ),
            destination_insights=DestinationInsights(
                why_recommended=(
                    live_map.summary[:240] + "…"
                    if live_map and live_map.summary and len(live_map.summary) > 240
                    else (live_map.summary if live_map and live_map.summary else f"{resolved_name} offers rich sightseeing, dining, and cultural landmarks.")
                ),
                popular_attractions=popular,
                hidden_gems=hidden,
                recommended_restaurants=[f"Local dining hubs in central {resolved_name}"],
                accommodation_areas=[f"Central {resolved_name} near transit & landmarks"],
                transportation_options=(
                    [f"Transit from {origin} to {resolved_name}", "Local metro, cabs, or walking routes"]
                    if origin
                    else ["Local metro, cabs, auto-rickshaws, or walking routes"]
                ),
            ),
            travel_tips=[
                f"Coordinates: {live_map.lat:.4f}, {live_map.lng:.4f}" if live_map else "Group nearby sights per day.",
                "Verify local monument timings and seasonal closures before departure.",
            ],
            disclaimer="Grounded in live OpenStreetMap/Wikipedia/Weather APIs. Add GEMINI_API_KEY in backend/.env for Gemini LLM reasoning.",
        )
        return _reconcile_budget(plan), live_map, live_weather
