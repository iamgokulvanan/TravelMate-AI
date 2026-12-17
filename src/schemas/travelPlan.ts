import { z } from 'zod'

export const extractedPreferencesSchema = z.object({
  origin: z.string().nullable().optional(),
  destination: z.string().nullable().optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  duration_days: z.number().nullable().optional(),
  travelers: z.number().nullable().optional(),
  travel_type: z.string().nullable().optional(),
  total_budget: z.number().nullable().optional(),
  budget_per_person: z.number().nullable().optional(),
  currency: z.string().default('INR'),
  transportation_preference: z.string().nullable().optional(),
  accommodation_preference: z.string().nullable().optional(),
  food_preference: z.string().nullable().optional(),
  interests: z.array(z.string()).default([]),
})

export const planActivitySchema = z.object({
  time: z.enum(['Morning', 'Afternoon', 'Evening']).default('Morning'),
  place: z.string().min(1),
  description: z.string().min(1),
  duration_hours: z.number().default(2),
  estimated_cost: z.number().min(0).default(0),
  travel_note: z.string().nullable().optional(),
})

export const planDaySchema = z.object({
  day: z.number().int().min(1),
  title: z.string().min(1),
  activities: z.array(planActivitySchema).default([]),
  day_notes: z.string().nullable().optional(),
})

export const budgetBreakdownSchema = z.object({
  transportation: z.number().min(0).default(0),
  accommodation: z.number().min(0).default(0),
  food: z.number().min(0).default(0),
  sightseeing: z.number().min(0).default(0),
  activities: z.number().min(0).default(0),
  miscellaneous: z.number().min(0).default(0),
  total_estimated_cost: z.number().min(0).default(0),
  per_person_cost: z.number().min(0).default(0),
  daily_average_cost: z.number().min(0).default(0),
  remaining_budget: z.number().default(0),
  is_over_budget: z.boolean().default(false),
  budget_alternatives: z.array(z.string()).default([]),
  pricing_note: z
    .string()
    .default('Estimated planning figures, not verified live fares or hotel rates.'),
})

export const destinationInsightsSchema = z.object({
  why_recommended: z.string().default(''),
  popular_attractions: z.array(z.string()).default([]),
  hidden_gems: z.array(z.string()).default([]),
  recommended_restaurants: z.array(z.string()).default([]),
  accommodation_areas: z.array(z.string()).default([]),
  transportation_options: z.array(z.string()).default([]),
})

export const structuredTravelPlanSchema = z.object({
  response_type: z.enum(['travel_plan', 'clarification']).default('travel_plan'),
  assistant_message: z.string().min(1),
  follow_up_questions: z.array(z.string()).default([]),
  extracted_preferences: extractedPreferencesSchema.default({ currency: 'INR', interests: [] }),
  trip_title: z.string().default('Custom Travel Plan'),
  origin: z.string().nullable().optional(),
  destination: z.string().nullable().optional(),
  duration_days: z.number().int().min(1).default(1),
  travelers: z.number().int().min(1).default(1),
  travel_type: z.string().nullable().optional(),
  estimated_budget: z.number().min(0).default(0),
  currency: z.string().default('INR'),
  itinerary: z.array(planDaySchema).default([]),
  budget_breakdown: budgetBreakdownSchema.nullable().optional(),
  destination_insights: destinationInsightsSchema.nullable().optional(),
  travel_tips: z.array(z.string()).default([]),
  disclaimer: z
    .string()
    .default(
      'Illustrative itinerary and estimated pricing; not verified live availability or ticket rates.',
    ),
})

export const liveMapSchema = z.object({
  provider: z.enum(['google_maps', 'openstreetmap']),
  destination_name: z.string(),
  formatted_address: z.string(),
  lat: z.number(),
  lng: z.number(),
  summary: z.string().nullable().optional(),
  image_url: z.string().nullable().optional(),
  attractions: z
    .array(
      z.object({
        name: z.string(),
        address: z.string().nullable().optional(),
        lat: z.number(),
        lng: z.number(),
      }),
    )
    .default([]),
  route_distance_text: z.string().nullable().optional(),
  route_duration_text: z.string().nullable().optional(),
  google_maps_url: z.string(),
})

export const liveWeatherSchema = z.object({
  provider: z.enum(['openweather', 'open_meteo']),
  location: z.string(),
  temperature_c: z.number(),
  feels_like_c: z.number(),
  condition: z.string(),
  humidity: z.number(),
  wind_kph: z.number(),
})

export const chatApiResponseSchema = z.object({
  status: z.enum(['live_ai', 'live_location_planner']),
  model: z.string(),
  interaction_id: z.string().nullable().optional(),
  plan: structuredTravelPlanSchema,
  live_map: liveMapSchema.nullable().optional(),
  live_weather: liveWeatherSchema.nullable().optional(),
  warnings: z.array(z.string()).default([]),
})

export const chatHistoryItemSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'ai']),
  text: z.string(),
  interaction_id: z.string().nullable().optional(),
  plan: structuredTravelPlanSchema.nullable().optional(),
  live_map: liveMapSchema.nullable().optional(),
  live_weather: liveWeatherSchema.nullable().optional(),
  warnings: z.array(z.string()).default([]),
  created_at: z.string(),
})

export const explorePlaceResponseSchema = z.object({
  query: z.string(),
  live_map: liveMapSchema.nullable().optional(),
  live_weather: liveWeatherSchema.nullable().optional(),
  google_maps_configured: z.boolean(),
  weather_configured: z.boolean(),
})
