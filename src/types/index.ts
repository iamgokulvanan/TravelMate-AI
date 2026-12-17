export interface Activity {
  id: string
  name: string
  hours: number
  cost: number
}

export interface Day {
  day: number
  date: string
  activities: Activity[]
}

export interface Trip {
  id: string
  destination: string
  start: string
  end: string
  travelers: number
  budget: number
  status: 'upcoming' | 'completed'
  image?: string
  notes?: string
}

export interface User {
  id: string
  name: string
  email: string
}

export type ExploreCategory =
  | 'Nature'
  | 'Beaches'
  | 'Mountains'
  | 'Historical'
  | 'Adventure'
  | 'Restaurants'
  | 'Hotels'

export interface Destination {
  id: string
  name: string
  region: string
  category: ExploreCategory
  tags: ExploreCategory[]
  image: string
  fallbackGradient: string
  summary: string
  bestTime: string
  estimatedDailyBudget: number
  highlights: string[]
  coordinates: {
    lat: number
    lng: number
    mapX: number
    mapY: number
  }
  sampleDays: Array<{
    activities: Array<{ name: string; hours: number; cost: number }>
  }>
}

export interface ExtractedTravelPreferences {
  origin?: string | null
  destination?: string | null
  start_date?: string | null
  end_date?: string | null
  duration_days?: number | null
  travelers?: number | null
  travel_type?: string | null
  total_budget?: number | null
  budget_per_person?: number | null
  currency: string
  transportation_preference?: string | null
  accommodation_preference?: string | null
  food_preference?: string | null
  interests: string[]
}

export interface PlanActivity {
  time: 'Morning' | 'Afternoon' | 'Evening'
  place: string
  description: string
  duration_hours: number
  estimated_cost: number
  travel_note?: string | null
}

export interface PlanDay {
  day: number
  title: string
  activities: PlanActivity[]
  day_notes?: string | null
}

export interface PlanBudgetBreakdown {
  transportation: number
  accommodation: number
  food: number
  sightseeing: number
  activities: number
  miscellaneous: number
  total_estimated_cost: number
  per_person_cost: number
  daily_average_cost: number
  remaining_budget: number
  is_over_budget: boolean
  budget_alternatives: string[]
  pricing_note: string
}

export interface DestinationInsights {
  why_recommended: string
  popular_attractions: string[]
  hidden_gems: string[]
  recommended_restaurants: string[]
  accommodation_areas: string[]
  transportation_options: string[]
}

export interface StructuredTravelPlan {
  response_type: 'travel_plan' | 'clarification'
  assistant_message: string
  follow_up_questions: string[]
  extracted_preferences: ExtractedTravelPreferences
  trip_title: string
  origin?: string | null
  destination?: string | null
  duration_days: number
  travelers: number
  travel_type?: string | null
  estimated_budget: number
  currency: string
  itinerary: PlanDay[]
  budget_breakdown?: PlanBudgetBreakdown | null
  destination_insights?: DestinationInsights | null
  travel_tips: string[]
  disclaimer: string
}

export interface LiveAttraction {
  name: string
  address?: string | null
  lat: number
  lng: number
}

export interface LiveMapData {
  provider: 'google_maps' | 'openstreetmap'
  destination_name: string
  formatted_address: string
  lat: number
  lng: number
  summary?: string | null
  image_url?: string | null
  attractions: LiveAttraction[]
  route_distance_text?: string | null
  route_duration_text?: string | null
  google_maps_url: string
}

export interface LiveWeatherData {
  provider: 'openweather' | 'open_meteo'
  location: string
  temperature_c: number
  feels_like_c: number
  condition: string
  humidity: number
  wind_kph: number
}

export interface ChatResponsePayload {
  status: 'live_ai' | 'live_location_planner'
  model: string
  interaction_id?: string | null
  plan: StructuredTravelPlan
  live_map?: LiveMapData | null
  live_weather?: LiveWeatherData | null
  warnings: string[]
}

export interface ChatHistoryItem {
  id: string
  role: 'user' | 'ai'
  text: string
  interaction_id?: string | null
  plan?: StructuredTravelPlan | null
  live_map?: LiveMapData | null
  live_weather?: LiveWeatherData | null
  warnings: string[]
  created_at: string
}

export interface ExplorePlaceResponse {
  query: string
  live_map?: LiveMapData | null
  live_weather?: LiveWeatherData | null
  google_maps_configured: boolean
  weather_configured: boolean
}

export interface ChatStatus {
  backend_reachable: boolean
  ai_configured: boolean
  maps_configured: boolean
  weather_configured: boolean
  model: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'ai'
  text: string
  at: string
  error?: boolean
  modelName?: string
  plan?: StructuredTravelPlan
  live_map?: LiveMapData | null
  live_weather?: LiveWeatherData | null
  warnings?: string[]
}

export interface SavedItineraryRecord {
  id: string
  destination: string
  start_date: string
  days_count: number
  total_cost: number
  days: Day[]
  created_at: string
}

export interface SavedBudgetRecord {
  id: string
  destination: string
  travelers: number
  days: number
  budget_limit: number
  transport: number
  stay: number
  food: number
  activities: number
  misc: number
  total_cost: number
  created_at: string
}

export interface DatabaseStatus {
  connected: boolean
  dialect: string
  persistent?: boolean
  note?: string | null
  tables: Record<string, number>
}
