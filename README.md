# TravelMate AI

Full-stack AI-powered travel planning application built with **React, TypeScript, Tailwind CSS, FastAPI, Google Gemini API, and PostgreSQL / SQLite**.

## Features
- **Authentication:** Email/password registration and login backed by `bcrypt` and `HttpOnly` JWT cookies.
- **AI Travel Chatbot:** Dynamic natural-language trip planning using Google Gemini (`gemini-4-hydrogen` via `google-genai`) with structured JSON itineraries, budget breakdowns, and live location/weather fallback.
- **Persistent Chat History:** Save, review, and clear conversation history per user.
- **Explore Full Map:** Global location search with live coordinates, weather, nearby landmarks, and Google Maps / OpenStreetMap Full Map View.
- **Itinerary & Budget Planners:** Interactive day-wise itinerary builder (with PDF export), expense charts, and database persistence across 5 tables (`users`, `trips`, `chat_messages`, `itineraries`, `budgets`).
- **Mobile Responsive UI:** Responsive navigation drawer, touch-friendly controls, and mobile-optimized layouts.

## Setup

### 1. Environment Variables
```bash
cp .env.example .env
cp backend/.env.example backend/.env
```
Configure `SECRET_KEY` (required) and optionally `DATABASE_URL` (PostgreSQL or SQLite), `GEMINI_API_KEY`, `GOOGLE_MAPS_API_KEY`, and `OPENWEATHER_API_KEY` in `backend/.env`. Optionally add `VITE_GOOGLE_MAPS_KEY` in `.env` for Google Maps Embed API.

### 2. Install Dependencies
```bash
npm install
pip install -r backend/requirements.txt
```

### 3. Build & Run Combined App (`http://localhost:8000`)
```bash
npm run build
uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```
- App: `http://localhost:8000`
- API Docs (Swagger): `http://localhost:8000/docs`

### 4. Tests
```bash
npm test
python -m unittest discover -s backend/tests -v
```
