import { describe, expect, test } from 'vitest'
import {
  chatApiResponseSchema,
  chatHistoryItemSchema,
  explorePlaceResponseSchema,
  structuredTravelPlanSchema,
} from './travelPlan'

describe('TravelMate AI structured response schemas', () => {
  test('validates well-formed AI response and rejects malformed data', () => {
    expect(() => structuredTravelPlanSchema.parse({})).toThrow()

    const parsed = chatApiResponseSchema.parse({
      status: 'live_ai',
      model: 'gemini-4-hydrogen',
      interaction_id: 'int-1',
      plan: {
        response_type: 'travel_plan',
        assistant_message: 'Your 3-day Ooty plan is ready.',
        trip_title: '3-Day Ooty Trip',
        origin: 'Coimbatore',
        destination: 'Ooty',
        duration_days: 3,
        travelers: 2,
        estimated_budget: 5000,
        currency: 'INR',
        itinerary: [
          {
            day: 1,
            title: 'Explore Ooty',
            activities: [
              {
                time: 'Morning',
                place: 'Ooty Lake',
                description: 'Boating and lakeside walk',
                duration_hours: 2,
                estimated_cost: 200,
              },
            ],
          },
        ],
        budget_breakdown: {
          transportation: 1500,
          accommodation: 1800,
          food: 900,
          sightseeing: 400,
          activities: 300,
          miscellaneous: 100,
          total_estimated_cost: 5000,
          per_person_cost: 2500,
          daily_average_cost: 1666.67,
          remaining_budget: 0,
          is_over_budget: false,
          budget_alternatives: [],
          pricing_note: 'Estimated figures',
        },
        travel_tips: ['Book early'],
      },
      warnings: [],
    })
    expect(parsed.plan.destination).toBe('Ooty')
  })

  test('validates chat history and explore place payloads', () => {
    const hist = chatHistoryItemSchema.parse({
      id: 'h-1',
      role: 'user',
      text: 'Plan a trip to Munnar',
      warnings: [],
      created_at: '2026-12-17T12:00:00Z',
    })
    expect(hist.role).toBe('user')

    const place = explorePlaceResponseSchema.parse({
      query: 'Munnar',
      live_map: {
        provider: 'openstreetmap',
        destination_name: 'Munnar',
        formatted_address: 'Munnar, Idukki, Kerala, India',
        lat: 10.0889,
        lng: 77.0595,
        attractions: [],
        google_maps_url: 'https://www.google.com/maps/search/?api=1&query=Munnar',
      },
      live_weather: {
        provider: 'open_meteo',
        location: 'Munnar',
        temperature_c: 21.5,
        feels_like_c: 21.0,
        condition: 'Partly cloudy',
        humidity: 70,
        wind_kph: 8.2,
      },
      google_maps_configured: false,
      weather_configured: false,
    })
    expect(place.live_map?.lat).toBeCloseTo(10.0889)
  })
})
