import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("SECRET_KEY", "test-secret-key-for-unit-tests-only")

from app.database import Base, get_db  # noqa: E402
from app.routers.chat import get_ai_service, get_maps_service, get_weather_service  # noqa: E402
from app.schemas import ChatRequest, LiveAttraction, LiveMapData, LiveWeatherData  # noqa: E402
from app.services.travel_ai import AIConfigurationError, GeminiTravelPlannerService  # noqa: E402
from main import app  # noqa: E402


def _make_plan_json(
    *,
    title: str,
    origin: str | None,
    destination: str | None,
    days: int,
    travelers: int,
    travel_type: str,
    budget: float,
    response_type: str = "travel_plan",
    follow_ups: list[str] | None = None,
) -> str:
    itinerary = (
        [
            {
                "day": d,
                "title": f"Day {d} in {destination}",
                "activities": [
                    {
                        "time": "Morning",
                        "place": f"{destination} Sight {d}A",
                        "description": "Morning exploration",
                        "duration_hours": 3.0,
                        "estimated_cost": round(budget / max(1, days) * 0.25, 2),
                        "travel_note": "Grouped geographically",
                    },
                    {
                        "time": "Afternoon",
                        "place": f"{destination} Sight {d}B",
                        "description": "Afternoon local attraction",
                        "duration_hours": 2.5,
                        "estimated_cost": round(budget / max(1, days) * 0.2, 2),
                    },
                ],
            }
            for d in range(1, days + 1)
        ]
        if response_type == "travel_plan" and destination
        else []
    )
    payload = {
        "response_type": response_type,
        "assistant_message": f"Generated plan for {destination or 'clarification'}",
        "follow_up_questions": follow_ups or [],
        "extracted_preferences": {
            "origin": origin,
            "destination": destination,
            "duration_days": days,
            "travelers": travelers,
            "travel_type": travel_type,
            "total_budget": budget,
            "currency": "INR",
            "interests": ["Sightseeing"],
        },
        "trip_title": title,
        "origin": origin,
        "destination": destination,
        "duration_days": days,
        "travelers": travelers,
        "travel_type": travel_type,
        "estimated_budget": budget,
        "currency": "INR",
        "itinerary": itinerary,
        "budget_breakdown": {
            "transportation": round(budget * 0.3, 2),
            "accommodation": round(budget * 0.35, 2),
            "food": round(budget * 0.2, 2),
            "sightseeing": round(budget * 0.08, 2),
            "activities": round(budget * 0.05, 2),
            "miscellaneous": round(budget * 0.02, 2),
        },
        "destination_insights": {
            "why_recommended": f"Great destination: {destination}",
            "popular_attractions": [f"{destination} Main Spot"],
            "hidden_gems": [f"{destination} Quiet Trail"],
            "recommended_restaurants": [f"{destination} Local Kitchen"],
            "accommodation_areas": [f"Central {destination}"],
            "transportation_options": ["Local cab / transit"],
        },
        "travel_tips": ["Verify seasonal timings locally."],
    }
    return json.dumps(payload)


class TravelAiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._tmpdir = tempfile.TemporaryDirectory()
        db_path = Path(cls._tmpdir.name) / "test_ai.db"
        cls.engine = create_engine(
            f"sqlite:///{db_path}",
            connect_args={"check_same_thread": False},
        )
        cls.TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=cls.engine)
        Base.metadata.create_all(bind=cls.engine)

        def override_get_db():
            db = cls.TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        cls.client = TestClient(app)

        reg = cls.client.post(
            "/auth/register",
            json={"name": "Tester", "email": "tester@example.com", "password": "password123"},
        )
        assert reg.status_code == 201

    @classmethod
    def tearDownClass(cls) -> None:
        app.dependency_overrides.clear()
        cls.engine.dispose()
        cls._tmpdir.cleanup()

    def tearDown(self) -> None:
        app.dependency_overrides.pop(get_ai_service, None)

    def test_chat_status_endpoint(self) -> None:
        res = self.client.get("/chat/status")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("ai_configured", body)
        self.assertIn("maps_configured", body)
        self.assertIn("weather_configured", body)
        self.assertIn("model", body)

    def test_missing_gemini_key_uses_live_location_planner(self) -> None:
        with self.assertRaises(AIConfigurationError):
            GeminiTravelPlannerService(api_key="").generate_plan(
                ChatRequest(message="Delhi plan and budget")
            )

        fake_maps = MagicMock()
        fake_maps.is_configured = False

        async def _fake_map(destination: str, origin: str | None = None):
            return LiveMapData(
                provider="openstreetmap",
                destination_name="Delhi",
                formatted_address="Delhi, India",
                lat=28.6139,
                lng=77.209,
                summary="Capital territory of India.",
                attractions=[
                    LiveAttraction(name="Red Fort", address="1.2 km from center", lat=28.6562, lng=77.241),
                    LiveAttraction(name="India Gate", address="2.1 km from center", lat=28.6129, lng=77.2295),
                ],
                google_maps_url="https://www.google.com/maps/search/?api=1&query=Delhi",
            )

        async def _fake_weather(destination: str, lat=None, lng=None):
            return LiveWeatherData(
                provider="open_meteo",
                location="Delhi",
                temperature_c=24.0,
                feels_like_c=23.5,
                condition="Clear sky",
                humidity=40,
                wind_kph=6.5,
            )

        fake_maps.fetch_destination_map = _fake_map
        fake_weather = MagicMock()
        fake_weather.is_configured = False
        fake_weather.fetch_weather = _fake_weather

        app.dependency_overrides[get_ai_service] = lambda: GeminiTravelPlannerService(api_key="")
        app.dependency_overrides[get_maps_service] = lambda: fake_maps
        app.dependency_overrides[get_weather_service] = lambda: fake_weather
        try:
            res = self.client.post("/chat/message", json={"message": "Delhi plan and budget"})
        finally:
            app.dependency_overrides.pop(get_maps_service, None)
            app.dependency_overrides.pop(get_weather_service, None)

        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "live_location_planner")
        self.assertEqual(body["plan"]["destination"], "Delhi")
        self.assertEqual(body["live_map"]["formatted_address"], "Delhi, India")
        self.assertEqual(body["live_weather"]["location"], "Delhi")
        self.assertGreater(len(body["plan"]["itinerary"]), 0)

    def test_invalid_ai_json_returns_502(self) -> None:
        fake_client = MagicMock()
        fake_client.interactions.create.return_value = SimpleNamespace(
            id="int-bad", output_text="{not-valid-json"
        )
        with patch("google.genai.Client", return_value=fake_client):
            app.dependency_overrides[get_ai_service] = lambda: GeminiTravelPlannerService(
                api_key="test-key"
            )
            res = self.client.post("/chat/message", json={"message": "Plan a 3-day trip to Ooty"})
        self.assertEqual(res.status_code, 502)

    def test_api_failure_returns_502(self) -> None:
        fake_client = MagicMock()
        fake_client.interactions.create.side_effect = RuntimeError("Upstream Gemini timeout")
        with patch("google.genai.Client", return_value=fake_client):
            app.dependency_overrides[get_ai_service] = lambda: GeminiTravelPlannerService(
                api_key="test-key"
            )
            res = self.client.post("/chat/message", json={"message": "Plan a trip to Bali"})
        self.assertEqual(res.status_code, 502)
        self.assertIn("Gemini API request failed", res.json()["detail"])

    def test_five_destination_scenarios_and_context_modifications(self) -> None:
        scenarios = [
            ("Plan a 3-day trip to Ooty from Coimbatore under ₹5,000 for 2 people.", "Coimbatore", "Ooty", 3, 2, "Leisure", 5000.0),
            ("I want to visit Kerala with my family for 5 days.", None, "Kerala", 5, 4, "Family", 25000.0),
            ("Plan a solo trip to Manali for 7 days.", None, "Manali", 7, 1, "Solo", 22000.0),
            ("I want to travel from Coimbatore to Goa with 4 friends for 4 days.", "Coimbatore", "Goa", 4, 5, "Friends", 30000.0),
            ("Plan a 6-day international honeymoon trip to Bali.", None, "Bali", 6, 2, "Honeymoon", 80000.0),
        ]

        for prompt, origin, dest, days, travelers, ttype, budget in scenarios:
            fake_client = MagicMock()
            fake_client.interactions.create.return_value = SimpleNamespace(
                id=f"int-{dest.lower()}",
                output_text=_make_plan_json(
                    title=f"{days}-Day {dest} Trip",
                    origin=origin,
                    destination=dest,
                    days=days,
                    travelers=travelers,
                    travel_type=ttype,
                    budget=budget,
                ),
            )
            with patch("google.genai.Client", return_value=fake_client):
                app.dependency_overrides[get_ai_service] = lambda: GeminiTravelPlannerService(
                    api_key="test-key"
                )
                res = self.client.post("/chat/message", json={"message": prompt})

            self.assertEqual(res.status_code, 200, msg=f"Failed scenario: {dest}")
            data = res.json()
            self.assertEqual(data["status"], "live_ai")
            self.assertEqual(data["plan"]["destination"], dest)
            self.assertEqual(data["plan"]["duration_days"], days)
            self.assertEqual(data["plan"]["travelers"], travelers)
            self.assertEqual(len(data["plan"]["itinerary"]), days)
            self.assertEqual(
                data["plan"]["budget_breakdown"]["per_person_cost"],
                round(data["plan"]["budget_breakdown"]["total_estimated_cost"] / travelers, 2),
            )

        # Follow-up modification preserves previous_interaction_id & current_plan
        followup_client = MagicMock()
        followup_client.interactions.create.return_value = SimpleNamespace(
            id="int-ooty-v2",
            output_text=_make_plan_json(
                title="3-Day Ooty Family Trip",
                origin="Coimbatore",
                destination="Ooty",
                days=3,
                travelers=4,
                travel_type="Family",
                budget=8000.0,
            ),
        )
        with patch("google.genai.Client", return_value=followup_client):
            app.dependency_overrides[get_ai_service] = lambda: GeminiTravelPlannerService(
                api_key="test-key"
            )
            mod_res = self.client.post(
                "/chat/message",
                json={
                    "message": "Change my budget to ₹8,000 and make it a family trip",
                    "previous_interaction_id": "int-ooty",
                    "history": [
                        {"role": "user", "content": "Plan a 3-day trip to Ooty"},
                        {"role": "assistant", "content": "Generated 3-day Ooty plan"},
                    ],
                    "current_plan": {"destination": "Ooty", "duration_days": 3},
                },
            )
        self.assertEqual(mod_res.status_code, 200)
        self.assertEqual(mod_res.json()["interaction_id"], "int-ooty-v2")
        self.assertEqual(mod_res.json()["plan"]["travel_type"], "Family")
        self.assertEqual(mod_res.json()["plan"]["estimated_budget"], 8000.0)
        call_kwargs = followup_client.interactions.create.call_args.kwargs
        self.assertEqual(call_kwargs["previous_interaction_id"], "int-ooty")
        self.assertIn("CURRENT ACTIVE TRAVEL PLAN JSON", call_kwargs["input"])

        # Verify persisted chat history and clear history
        hist_res = self.client.get("/chat/history")
        self.assertEqual(hist_res.status_code, 200)
        self.assertGreaterEqual(len(hist_res.json()), 2)

        clear_res = self.client.delete("/chat/history")
        self.assertEqual(clear_res.status_code, 200)
        self.assertGreaterEqual(clear_res.json()["deleted"], 2)

        hist_after = self.client.get("/chat/history")
        self.assertEqual(hist_after.status_code, 200)
        self.assertEqual(hist_after.json(), [])

    def test_trip_status_toggle_and_explore_endpoint(self) -> None:
        create_res = self.client.post(
            "/trips/create",
            json={
                "destination": "Munnar",
                "start": "2027-02-01",
                "end": "2027-02-04",
                "travelers": 2,
                "budget": 12000,
                "status": "upcoming",
            },
        )
        self.assertEqual(create_res.status_code, 201)
        trip_id = create_res.json()["id"]

        patch_res = self.client.patch(f"/trips/{trip_id}/status", json={"status": "completed"})
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["status"], "completed")

        explore_res = self.client.get("/explore/place", params={"q": "Ooty"})
        self.assertEqual(explore_res.status_code, 200)
        self.assertEqual(explore_res.json()["query"], "Ooty")

    def test_unified_spa_routes_and_assets(self) -> None:
        for route in ("/", "/login", "/chat", "/explore"):
            res = self.client.get(route)
            self.assertEqual(res.status_code, 200, msg=f"Failed route {route}")
            self.assertIn("text/html", res.headers.get("content-type", ""))

        img_res = self.client.get("/images/hero-travel.jpg")
        self.assertEqual(img_res.status_code, 200)

        unknown_api = self.client.get("/auth/nonexistent-endpoint")
        self.assertEqual(unknown_api.status_code, 404)

    def test_itineraries_budgets_and_db_status(self) -> None:
        itin_res = self.client.post(
            "/itineraries/",
            json={
                "destination": "Ooty",
                "start_date": "2027-01-10",
                "days": [
                    {
                        "day": 1,
                        "date": "Sun Jan 10 2027",
                        "activities": [
                            {"id": "a1", "name": "Ooty Lake", "hours": 2, "cost": 300}
                        ],
                    }
                ],
            },
        )
        self.assertEqual(itin_res.status_code, 201)
        itin_id = itin_res.json()["id"]
        self.assertEqual(itin_res.json()["total_cost"], 300)

        itin_list = self.client.get("/itineraries/")
        self.assertEqual(itin_list.status_code, 200)
        self.assertTrue(any(x["id"] == itin_id for x in itin_list.json()))

        bud_res = self.client.post(
            "/budgets/",
            json={
                "destination": "Ooty",
                "travelers": 2,
                "days": 3,
                "budget_limit": 15000,
                "transport": 3000,
                "stay": 5000,
                "food": 2000,
                "activities": 1500,
                "misc": 500,
            },
        )
        self.assertEqual(bud_res.status_code, 201)
        bud_id = bud_res.json()["id"]
        self.assertEqual(bud_res.json()["total_cost"], 12000)

        db_res = self.client.get("/db/status")
        self.assertEqual(db_res.status_code, 200)
        db_body = db_res.json()
        self.assertTrue(db_body["connected"])
        self.assertEqual(set(db_body["tables"].keys()), {"users", "trips", "chat_messages", "itineraries", "budgets"})
        self.assertGreaterEqual(db_body["tables"]["itineraries"], 1)
        self.assertGreaterEqual(db_body["tables"]["budgets"], 1)

        self.assertEqual(self.client.delete(f"/itineraries/{itin_id}").status_code, 204)
        self.assertEqual(self.client.delete(f"/budgets/{bud_id}").status_code, 204)

    def test_vercel_entrypoint_and_postgres_url_normalization(self) -> None:
        from app.config import Settings

        s = Settings(database_url="postgres://user:pass@db.example.com:5432/travelmate?sslmode=require")
        self.assertTrue(s.resolved_database_url.startswith("postgresql+psycopg2://"))

        root_dir = BACKEND_DIR.parent
        if str(root_dir) not in sys.path:
            sys.path.insert(0, str(root_dir))
        from api.index import app as vercel_app

        vercel_client = TestClient(vercel_app)
        self.assertEqual(vercel_client.get("/health").status_code, 200)
        self.assertEqual(vercel_client.get("/chat/status").status_code, 200)

    def test_render_entrypoints_frontend_cors_and_invalid_db_guard(self) -> None:
        from app.config import Settings
        from app.main import app as backend_app_main

        self.assertIsNotNone(backend_app_main)

        s_cors = Settings(frontend_url="https://travel-mate-ai-beryl.vercel.app/")
        self.assertIn("https://travel-mate-ai-beryl.vercel.app", s_cors.cors_origins_list)

        s_bad_db = Settings(database_url="sb_publishable_example_key")
        self.assertIsNotNone(s_bad_db.database_config_warning)
        self.assertTrue(s_bad_db.resolved_database_url.startswith("sqlite:///"))

        s_at_pw = Settings(database_url="postgresql://postgres:Pass@123@db.example.com:5432/postgres")
        self.assertEqual(
            s_at_pw.resolved_database_url,
            "postgresql+psycopg2://postgres:Pass%40123@db.example.com:5432/postgres",
        )


if __name__ == "__main__":
    unittest.main()
